Page({
  data: {
    isRecording: false,
    recordingTime: 0,
    recordingTimeText: '00:00',
    waveformData: [],
    audioPath: '',
    transcribedText: '',
    timer: null,
    recognitionTimer: null, // 实时识别定时器
    recognitionInterval: 1000, // 每3秒识别一次
    lastRecognitionTime: 0, // 上次识别的时间点
    accumulatedText: '', // 累积的识别文本
    // 跳转参数：默认回到状态记录页；如需回传给 ai 页面，可带 returnMode=back
    returnPage: '/subpackages/follow/record-status',
    textParam: 'feelings',
    returnMode: 'redirect'
  },

  onLoad: function (options = {}) {
    // 初始化波形数据（25个柱子），不录音时中间高两边低
    const waveformData = [];
    const totalBars = 20;

    for (let i = 0; i < totalBars; i++) {
      waveformData.push(200);
    }

    this.setData({
      waveformData: waveformData,
      returnPage: options.returnPage || '/subpackages/follow/record-status',
      textParam: options.textParam || 'feelings',
      returnMode: options.returnMode || 'redirect'
    });
    console.log('波形数据初始化:', waveformData);
  },

  // 返回 - 总是返回到 record-status 页面
  onBack: function () {
    if (this.data.returnMode === 'back') {
      wx.navigateBack();
    } else {
      wx.redirectTo({
        url: this.data.returnPage || '/subpackages/follow/record-status'
      });
    }
  },

  // 开始录音
  onStartRecord: function () {
    this.setData({
      isRecording: true,
      recordingTime: 0,
      recordingTimeText: '00:00',
      transcribedText: '',
      accumulatedText: '',
      lastRecognitionTime: 0
    });

    // 开始录音
    const recorderManager = wx.getRecorderManager();

    recorderManager.onStart(() => {
      console.log('录音开始');
      // 开始计时
      this.startTimer();
      // 开始实时识别
      this.startRealTimeRecognition();
    });

    recorderManager.onError((err) => {
      console.error('录音错误:', err);
      wx.showToast({
        title: '录音失败',
        icon: 'none'
      });
      this.stopTimer();
      this.stopRealTimeRecognition();
      this.setData({
        isRecording: false
      });
    });

    // 录音配置
    const options = {
      duration: 60000, // 最长60秒
      sampleRate: 16000,
      numberOfChannels: 1,
      encodeBitRate: 96000,
      format: 'aac' // 使用 aac（m4a）以兼容云函数
    };

    recorderManager.start(options);
    this.recorderManager = recorderManager;

    // 更新波形动画
    this.updateWaveform();
  },

  // 开始实时识别
  startRealTimeRecognition: function () {
    this.stopRealTimeRecognition(); // 先清除之前的定时器

    // 每3秒进行一次识别
    const recognitionTimer = setInterval(async () => {
      if (!this.data.isRecording) {
        this.stopRealTimeRecognition();
        return;
      }

      try {
        await this.performRealTimeRecognition();
      } catch (error) {
        console.error('实时识别错误:', error);
      }
    }, this.data.recognitionInterval);

    this.setData({
      recognitionTimer: recognitionTimer
    });
  },

  // 停止实时识别
  stopRealTimeRecognition: function () {
    if (this.data.recognitionTimer) {
      clearInterval(this.data.recognitionTimer);
      this.setData({
        recognitionTimer: null
      });
    }
  },

  // 执行实时识别
  // 兼容云函数返回结构，提取文本，空字符串也算成功
  extractAsrText: function (res) {
    if (!res) return '';
    // 兼容多层 result：优先 result.result.Result，再退化
    const r = (res.result && res.result.result) || res.result || res;
    if (!r) return '';
    if (typeof r.Result === 'string') return r.Result;
    if (typeof r.text === 'string') return r.text;
    if (Array.isArray(r.WordList)) return r.WordList.join(' ');
    if (typeof r.result === 'string') return r.result;
    return '';
  },

  performRealTimeRecognition: async function () {
    if (!this.data.isRecording || !this.recorderManager) return;

    const currentTime = this.data.recordingTime;
    const timeSinceLastRecognition = currentTime - this.data.lastRecognitionTime;

    // 如果距离上次识别未到间隔，直接返回
    if (timeSinceLastRecognition < 3) return;

    // 分段录音策略：停止当前录音拿片段识别，再恢复录音
    const currentRecorder = this.recorderManager;

    // 包一层 Promise，只在确实识别失败时才记录错误，不直接 throw 影响后续
    await new Promise((resolve) => {
      currentRecorder.onStop(async (res) => {
        const tempAudioPath = res.tempFilePath;
        console.log('获取临时录音片段进行识别:', tempAudioPath);

        try {
          const fileSystemManager = wx.getFileSystemManager();
          const audioData = fileSystemManager.readFileSync(tempAudioPath, 'base64');

          const result = await wx.cloud.callFunction({
            name: 'asr',
            data: { audioBase64: audioData }
          });

          console.log('实时识别结果:', result);

          const newText = this.extractAsrText(result);
          // 空字符串也视为成功一次（不追加文本，但更新 lastRecognitionTime）
          const accumulatedText = (this.data.accumulatedText || '') + (newText || '');
          this.setData({
            transcribedText: accumulatedText,
            accumulatedText: accumulatedText,
            lastRecognitionTime: currentTime
          });
        } catch (error) {
          // 仅记录错误，不中断后续分段流程
          console.error('实时识别失败（已忽略，继续录音）:', error);
          this.setData({ lastRecognitionTime: currentTime });
        }

        // 若仍在录音，立即重新开始录音
        if (this.data.isRecording) {
          const newRecorder = wx.getRecorderManager();
          newRecorder.onStart(() => {
            console.log('重新开始录音');
          });
          newRecorder.onError((err) => {
            console.error('重新录音错误:', err);
            this.setData({ isRecording: false });
          });
          newRecorder.start({
            duration: 60000,
            sampleRate: 16000,
            numberOfChannels: 1,
            encodeBitRate: 96000,
            format: 'aac' // 使用 aac（m4a）以兼容云函数
          });
          this.recorderManager = newRecorder;
        }

        resolve();
      });

      currentRecorder.stop();
    });
  },

  // 开始计时器
  startTimer: function () {
    this.stopTimer(); // 先清除之前的计时器

    const timer = setInterval(() => {
      const time = this.data.recordingTime + 1;
      const minutes = Math.floor(time / 60);
      const seconds = time % 60;
      const timeText = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

      this.setData({
        recordingTime: time,
        recordingTimeText: timeText
      });
    }, 1000);

    this.setData({
      timer: timer
    });
  },

  // 停止计时器
  stopTimer: function () {
    if (this.data.timer) {
      clearInterval(this.data.timer);
      this.setData({
        timer: null
      });
    }
  },

  // 停止录音
  onStopRecord: function () {
    if (!this.data.isRecording) return;

    // 停止计时器和实时识别
    this.stopTimer();
    this.stopRealTimeRecognition();

    this.setData({
      isRecording: false
    });

    if (this.recorderManager) {
      this.recorderManager.stop();

      this.recorderManager.onStop(async (res) => {
        console.log('录音结束', res);
        const audioPath = res.tempFilePath;
        this.setData({
          audioPath: audioPath
        });

        // 停止录音后，恢复波形为中间高两边低的渐变效果
        const waveformData = [];
        const totalBars = 20;
        for (let i = 0; i < totalBars; i++) {
          waveformData.push(200);
        }
        this.setData({
          waveformData: waveformData
        });

        // 如果已经有实时识别的文本，使用它；否则进行最终识别
        if (this.data.transcribedText && this.data.transcribedText.trim()) {
          // wx.showToast({
          //   title: '识别完成',
          //   icon: 'success',
          //   duration: 2000
          // });
        } else {
          // 进行最终识别（识别剩余部分）
          // wx.showLoading({
          //   title: '最终识别中...',
          //   mask: true
          // });

          try {
            // 读取音频文件并转换为 base64
            const fileSystemManager = wx.getFileSystemManager();
            const audioData = fileSystemManager.readFileSync(audioPath, 'base64');

            console.log('音频文件读取成功，开始调用云函数');
            console.log('音频文件编码',audioData);

            // 调用云函数进行语音识别
            const result = await wx.cloud.callFunction({
              name: 'asr',
              data: {
                audioBase64: audioData
              }
            });

            console.log('云函数返回:', result);

            wx.hideLoading();

            // 处理识别结果
            const finalText =
              (this.data.accumulatedText || '') + (this.extractAsrText(result) || '');
            const trimmed = finalText.trim();
            this.setData({
              transcribedText: finalText,
              accumulatedText: finalText
            });

            // wx.showToast({
            //   title: trimmed ? '识别成功' : '未识别到语音',
            //   icon: trimmed ? 'success' : 'none',
            //   duration: 2000
            // });
          } catch (error) {
            wx.hideLoading();
            console.warn('语音识别为空或失败，返回空字符串:', error);
            // 不提示错误，直接视为空结果
            this.setData({
              transcribedText: this.data.accumulatedText || '',
              accumulatedText: this.data.accumulatedText || ''
            });
          }
        }
      });
    }
  },

  // 更新波形动画
  updateWaveform: function () {
    if (!this.data.isRecording) return;

    const waveformData = [];
    const totalBars = 20;
    const centerIndex = Math.floor(totalBars / 2);
    const maxHeight = 200;
    const minHeight = 60;

    for (let i = 0; i < totalBars; i++) {
      // 计算距离中心的距离
      const distanceFromCenter = Math.abs(i - centerIndex);
      const maxDistance = centerIndex;
      // 使用二次函数创建平滑的渐变效果，加上随机波动
      const ratio = 1 - Math.pow(distanceFromCenter / maxDistance, 1.5);
      const baseHeight = minHeight + (maxHeight - minHeight) * ratio;
      // 添加随机波动，中间波动大，两边波动小
      const randomFactor = (1 - distanceFromCenter / maxDistance) * 0.4 + 0.1;
      const height = baseHeight + (Math.random() - 0.5) * 60 * randomFactor;
      waveformData.push(Math.max(minHeight, Math.round(height)));
    }

    this.setData({
      waveformData: waveformData
    });

    // 继续更新波形
    setTimeout(() => {
      this.updateWaveform();
    }, 200);
  },

  // 取消 - 总是返回到 record-status 页面
  onCancel: function () {
    if (this.data.isRecording) {
      this.onStopRecord();
    }
  },

  // 确认
  onConfirm: function () {
    const { audioPath, transcribedText } = this.data;

    if (!audioPath && !transcribedText) {
      // 如果从 AI 页进入：直接带空字符串返回 AI，不提示报错
      const page = this.data.returnPage || '/subpackages/follow/record-status';
      const param = this.data.textParam || 'feelings';
      if (page.indexOf('/subpackages/ai-chat/ai') === 0) {
        const connector = page.includes('?') ? '&' : '?';
        wx.redirectTo({
          url: `${page}${connector}${param}=`
        });
        return;
      }
      // 其他页面保持原逻辑：提示需要先录音
      wx.showToast({
        title: '请先录音',
        icon: 'none'
      });
      return;
    }

    // 如果有转录文本，返回给调用方
    if (transcribedText) {
      if (this.data.returnMode === 'back') {
        // 通过事件通道回传，并返回上一页
        const ec = this.getOpenerEventChannel && this.getOpenerEventChannel();
        if (ec && typeof ec.emit === 'function') {
          ec.emit('voiceText', transcribedText);
        }
        wx.navigateBack();
      } else {
        // 通过 redirectTo 方式携带参数返回（AI 页面使用）
        const page = this.data.returnPage || '/subpackages/follow/record-status';
        const param = this.data.textParam || 'feelings';
        const connector = page.includes('?') ? '&' : '?';
        wx.redirectTo({
          url: `${page}${connector}${param}=${encodeURIComponent(transcribedText)}`
        });
      }
    } else {
      // 没有转录文本但有音频：带空字符串返回
      if (this.data.returnMode === 'back') {
        const ec = this.getOpenerEventChannel && this.getOpenerEventChannel();
        if (ec && typeof ec.emit === 'function') {
          ec.emit('voiceText', '');
        }
        wx.navigateBack();
      } else {
        const page = this.data.returnPage || '/subpackages/follow/record-status';
        const param = this.data.textParam || 'feelings';
        const connector = page.includes('?') ? '&' : '?';
        wx.redirectTo({
          url: `${page}${connector}${param}=`
        });
      }
    }
  },

  // 页面卸载时清理计时器
  onUnload: function () {
    this.stopTimer();
    this.stopRealTimeRecognition();
  }
});

