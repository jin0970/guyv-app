Page({
  data: {
    messages: [],
    talkingTag: false,
    chatHistory: [], // 历史聊天记录列表（用于分页加载）
    historyPage: 1, // 历史记录当前页码
    historyPageSize: 10, // 每页加载数量
    hasMoreHistory: true, // 是否还有更多历史记录
    isLoadingHistory: false, // 是否正在加载历史记录
    loadedHistoryIds: [], // 已加载的历史记录ID，避免重复加载
    historyLoaded: false, // 是否已加载过历史记录（只能触发一次）
    questionList: [
      {
        question: '脊椎疼，是什么原因，怎么缓解？',
        img:'https://test-1381697872.cos.ap-beijing.myqcloud.com/ai-quest1.png'
      },
      {
        question: '盆骨疼，是什么原因，怎么缓解？',
        img:'https://test-1381697872.cos.ap-beijing.myqcloud.com/ai-quest2.png'
      },
      {
        question: '肋骨疼，是什么原因，怎么缓解？',
        img:'https://test-1381697872.cos.ap-beijing.myqcloud.com/ai-quest3.png'
      },
      {
        question: '四肢疼，是什么原因，怎么缓解？',
        img:'https://test-1381697872.cos.ap-beijing.myqcloud.com/ai-quest4.png'
      }
    ],
    inputValue: '',
    inputLength: 0,
    // 以下字段原来用于本地“打字机”效果，现在改为配合 Agent 流式输出
    typingTimer: null,
    typingIndex: -1,
    typingFullText: '',
    typingCurrentText: '',
    introduction:
      '亲爱的朋友，您好呀。我是您的骨转移癌症关怀助手，很荣幸能与您相伴在这段艰难的时光。不管您此刻正经历着怎样的身体不适和心理压力，都请相信，我会一直在这里倾听您的心声，尽我所能为您提供支持和帮助。',
    lastMsgId: '',
    token: '',
    inputMaxLen: 20000,
    pending: false,
    pendingOutput: '',
    botId: 'ibot-scfhelloworld-cmk6pec267', // 与 example2-chat-with-agent 保持一致，按需替换
    // 本页绘制饼图
    showChart: false,
    pieColors: ['#DFF6C7', '#FFF5B2', '#F7D2B8', '#FFE2DF', '#D0F4EF'],
    pieLegend: [],
    chartSummary: ''
  },

  onLoad(options = {}) {
    // 每次进入都是新对话，清空当前消息
    this.setData({
      messages: [],
      talkingTag: false,
      chatHistory: [],
      historyPage: 1,
      hasMoreHistory: true,
      isLoadingHistory: false,
      loadedHistoryIds: [],
      historyLoaded: false
    });

    // 若从录音页带回文本，填入输入框
    if (options.voiceText) {
      this.applyVoiceText(options.voiceText);
    }

    // 接收月报透传并自动发起一条对话（每次进入即新会话）
    const eventChannel = this.getOpenerEventChannel && this.getOpenerEventChannel();
    const handler = (payload) => {
        const summary = payload && payload.summary;
        const daily = payload && payload.daily;
        const dailyRaw = payload && payload.dailyRaw; // 逗号分隔的 date:score 原始数据
        const dailyStr = dailyRaw || daily || '';
        // 在 AI 页内统计并绘制饼图
        this.buildLocalChart(dailyStr);
        const prompt = `以下为用户本月的每日原始状态（1最好，5最差）：\n${dailyStr || '(无明细)'}\n\n请你在本地完成统计（分布、平均、波动趋势），并给出温暖的总结、建议与鼓励；不要向用户提出任何问题，直接给出明确回复。无需等待或请求图片，你可忽略图片。`;
        this.sendSilentToAi(prompt, '', summary);
      };
    if (eventChannel && typeof eventChannel.once === 'function') {
      eventChannel.once('monthlyReport', handler);
    } else if (eventChannel && typeof eventChannel.on === 'function') {
      eventChannel.on('monthlyReport', handler);
    } else {
      // 无 opener 时不处理
    }
  },

  // 加载历史记录并插入到消息列表前面
  loadHistoryToMessages(page) {
    try {
      const allHistory = wx.getStorageSync('ai_chat_history') || [];
      const pageSize = this.data.historyPageSize;
      const startIndex = (page - 1) * pageSize;
      const endIndex = startIndex + pageSize;
      const pageHistory = allHistory.slice(startIndex, endIndex);

      // 过滤掉已加载的历史记录
      const newHistory = pageHistory.filter(item => !this.data.loadedHistoryIds.includes(item.id));

      if (newHistory.length === 0) {
        // 没有新的历史记录
        this.setData({
          hasMoreHistory: endIndex < allHistory.length,
        isLoadingHistory: false
        });
        if (endIndex >= allHistory.length) {
          wx.showToast({
            title: '没有更多历史记录了',
            icon: 'none',
            duration: 1500
          });
        }
        return;
      }

      // 将历史记录的消息插入到 messages 数组前面
      const historyMessages = [];
      newHistory.forEach(historyItem => {
        if (historyItem.messages && Array.isArray(historyItem.messages)) {
          // 为每条消息添加历史标记，避免与当前消息混淆
          historyItem.messages.forEach(msg => {
            historyMessages.push({
              ...msg,
              isHistory: true,
              historyId: historyItem.id
            });
          });
        }
      });

      // 将历史消息插入到前面
      const updatedMessages = historyMessages.concat(this.data.messages);
      const updatedLoadedIds = this.data.loadedHistoryIds.concat(newHistory.map(item => item.id));

      this.setData({
        messages: updatedMessages,
        loadedHistoryIds: updatedLoadedIds,
        historyPage: page,
        hasMoreHistory: endIndex < allHistory.length,
        isLoadingHistory: false,
        historyLoaded: page === 1, // 第一次加载时标记为已加载
        talkingTag: updatedMessages.length > 0
      });

      // 如果有新的历史记录，提示用户
      if (newHistory.length > 0) {
        wx.showToast({
          title: `已加载${newHistory.length}条历史记录`,
          icon: 'success',
          duration: 1500
        });
      }
    } catch (e) {
      console.error('加载历史记录失败', e);
      this.setData({
        isLoadingHistory: false,
        historyLoaded: page === 1 // 即使失败也标记为已加载，避免重复点击
      });
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      });
    }
  },

  // 保存历史记录（包含完整的问题和答案）
  saveChatHistory() {
    try {
      const history = wx.getStorageSync('ai_chat_history') || [];

      // 如果当前有完整的对话记录（至少包含一个问题和一个答案），保存为新的历史记录
      if (this.data.messages && this.data.messages.length >= 2) {
        const userMsgs = this.data.messages.filter(msg => msg.role === 'user');
        const assistantMsgs = this.data.messages.filter(msg => msg.role === 'assistant' && msg.text && msg.text.trim());

        // 确保至少有一个问题和答案
        if (userMsgs.length > 0 && assistantMsgs.length > 0) {
          const firstUserMsg = userMsgs[0];
          const newHistoryItem = {
            id: Date.now(),
            title: firstUserMsg.text.length > 20
              ? firstUserMsg.text.substring(0, 20) + '...'
              : firstUserMsg.text,
            messages: JSON.parse(JSON.stringify(this.data.messages)) // 保存完整的对话内容
          };

          // 检查是否已存在相同的会话（通过第一条用户消息判断）
          const existingIndex = history.findIndex(item => {
            const firstMsg = item.messages.find(msg => msg.role === 'user');
            return firstMsg && firstMsg.text === firstUserMsg.text;
          });

          if (existingIndex >= 0) {
            // 更新已存在的记录
            history[existingIndex] = newHistoryItem;
          } else {
            // 添加新记录到最前面，最多保存100条
            history.unshift(newHistoryItem);
            if (history.length > 100) {
              history.pop();
            }
          }

          wx.setStorageSync('ai_chat_history', history);
        }
      }
    } catch (e) {
      console.error('保存历史记录失败', e);
    }
  },

  // 点击加载历史记录（只能触发一次）
  loadHistoryByClick() {
    // 如果已经加载过或正在加载，则不处理
    if (this.data.historyLoaded || this.data.isLoadingHistory) {
      return;
    }

    // 加载第一页历史记录并插入到消息列表前面
    this.loadHistoryToMessages(1);
  },


  onUnload() {
    this.clearTypingTimer();
  },

  clearTypingTimer() {
    if (this.data.typingTimer) {
      clearInterval(this.data.typingTimer);
      this.setData({
        typingTimer: null,
        typingIndex: -1,
        typingFullText: '',
        typingCurrentText: ''
      });
    }
  },

  onSuggestionTap(e) {
    const { question } = e.currentTarget.dataset;
    if (!question) {
      console.error('未获取到问题内容');
      return;
    }
    this.setData({
      inputValue: question,
      inputLength: question.length
    });
    this.onSend(question).then(r => {});
  },

  // 录音入口：跳转录音页，回传语音转文字填入输入框
  onMicTap() {
    wx.navigateTo({
      // 从 AI 页进入：使用事件通道回传文本，navigateBack 返回
      url: '/subpackages/follow/record-audio?returnMode=back&textParam=voiceText',
      events: {
        voiceText: (payload) => {
          const text = typeof payload === 'string' ? payload : (payload && payload.text) || payload || '';
          this.applyVoiceText(text);
        }
      }
    });
  },

  // 将语音转文字填入输入框
  applyVoiceText(text = '') {
    const value = text || '';
    this.setData({
      inputValue: value,
      inputLength: value.length
    });
  },

  onInput(e) {
    const value = e.detail.value || '';
    this.setData({
      inputValue: value,
      inputLength: value.length
    });
  },

  /**
   * 静默向 AI 发送（不展示用户提问，只展示 AI 回答；可携带本地图片和统计摘要一起展示）
   * @param {string} prompt
   * @param {string} imageUrl 本地图表路径，可为空
   * @param {string} summaryText 展示用的统计摘要，可为空
   */
  async sendSilentToAi(prompt, imageUrl = '', summaryText = '') {
    const trimmed = (prompt || '').trim();
    if (!trimmed) return;

    // 先放一条包含统计值和本地图片的占位回复（若有）
    const summaryPart = summaryText ? `${summaryText}\n\n` : '';
    const imagePart = imageUrl ? `![本月状态分布](${imageUrl})\n\n` : '';
    const initText = summaryPart + imagePart;
    const newMessages = this.data.messages.concat([{
      role: 'assistant',
      text: initText,
      html: this.formatMarkdown(initText)
    }]);
    const aiIndex = newMessages.length - 1;
    this.setData({
      messages: newMessages,
      lastMsgId: `msg-${aiIndex}`,
      pending: true,
      pendingOutput: '',
      talkingTag: true
    });

    try {
      const res = await wx.cloud.extend.AI.bot.sendMessage({
        data: {
          botId: this.data.botId,
          msg: trimmed,
          // 传入现有对话，再附加这条隐藏的用户提问
      history: this.data.messages.map(m => ({ role: m.role, content: m.text })).concat([{ role: 'user', content: trimmed }])
        }
      });

      let acc = '';
      for await (let chunk of res.textStream) {
        acc += chunk;
        const msgs = this.data.messages;
        if (!msgs[aiIndex]) break;
        const merged = initText + acc;
        msgs[aiIndex].text = merged;
        msgs[aiIndex].html = this.formatMarkdown(merged);
        this.setData({
          messages: msgs,
          lastMsgId: `msg-${aiIndex}`,
          pending: false
        });
      }
    } catch (e) {
      console.error('AI sendMessage error (silent)', e);
      const msgs = this.data.messages;
      if (msgs[aiIndex]) {
        const fallback = '当前服务繁忙，请稍后再试～';
        msgs[aiIndex].text = fallback;
        msgs[aiIndex].html = this.formatMarkdown(fallback);
        this.setData({ messages: msgs });
      }
    } finally {
      this.setData({ pending: false });
      this.saveChatHistory(); // 依然存入历史，但首条只有 AI 回复
    }
  },

  async onSend(inputValue = null) {
    // 如果传入的是事件对象，忽略它
    if (inputValue && typeof inputValue === 'object' && inputValue.type === 'tap') {
      inputValue = null;
    }

    console.log('inputValue', inputValue);

    if (!this.data.inputValue.trim() && !inputValue) {
      wx.showToast({
        title: '请先输入问题',
        icon: 'none'
      });
      return;
    }
    if(!inputValue) {
      console.log('this.data.inputValue.trim();', this.data.inputValue.trim());
      inputValue = this.data.inputValue.trim();
    }

    // 追加用户消息和占位 AI 消息（与 example2 逻辑一致，只是结构为 role/text）
    const newMessages = this.data.messages.concat([
      { role: 'user', text: inputValue },
      { role: 'assistant', text: '', html: '' }
    ]);
    const aiIndex = newMessages.length - 1;

    this.setData({
      messages: newMessages,
      inputValue: '',
      inputLength: 0,
      lastMsgId: `msg-${aiIndex}`,
      pending: true,
      pendingOutput: '',
      talkingTag: true
    });

    try {
      const res = await wx.cloud.extend.AI.bot.sendMessage({
        data: {
          botId: this.data.botId,
          msg: inputValue,
          history: this.data.messages.map(message => ({
            role: message.role,
            content: message.text
          }))
        }
      });

      // 流式写入到最后一条 assistant 消息，效果与 example2 文本流一致
      let acc = '';
      for await (let chunk of res.textStream) {
        acc += chunk;
        const msgs = this.data.messages;
        if (!msgs[aiIndex]) break;
        msgs[aiIndex].text = acc;
        msgs[aiIndex].html = this.formatMarkdown(acc);
        this.setData({
          messages: msgs,
          lastMsgId: `msg-${aiIndex}`,
          pending: false
        });
      }
    } catch (e) {
      console.error('AI sendMessage error', e);
      const msgs = this.data.messages;
      if (msgs[aiIndex]) {
        const fallback = '当前服务有点忙，请稍后再试～';
        msgs[aiIndex].text = fallback;
        msgs[aiIndex].html = this.formatMarkdown(fallback);
        this.setData({ messages: msgs });
      }
      this.setData({ pending: false });
    }

    // 保存到历史记录
    this.saveChatHistory();
  },

  /**
   * 基于 dailyRaw/daily 数据在本页计算并绘制饼图
   */
  buildLocalChart(rawDailyStr = '') {
    const counts = {1:0,2:0,3:0,4:0,5:0};
    let total = 0;
    let sum = 0;
    if (rawDailyStr) {
      const parts = rawDailyStr.split(/[\n,]+/);
      parts.forEach(p => {
        const seg = (p || '').trim();
        if (!seg) return;
        const colonIdx = seg.lastIndexOf(':');
        const scoreStr = colonIdx >= 0 ? seg.slice(colonIdx + 1).trim() : seg;
        const s = parseInt(scoreStr, 10);
        if (!isNaN(s) && s >= 1 && s <= 5) {
          counts[s] += 1;
          total += 1;
          sum += s;
        }
      });
    }
    if (total === 0) {
      this.setData({ showChart: false });
      return;
    }
    const statusNames = {1:'很好',2:'一般',3:'不太好',4:'较差',5:'很差'};
    const avg = (sum / total).toFixed(2);
    const topStatus = Object.keys(counts).reduce((a,b)=> counts[a] >= counts[b] ? a : b);
    const summary = `本月共记录 ${total} 天。平均指数：${avg}（1最好，5最差）。最多状态：${statusNames[topStatus]}（${counts[topStatus]} 天）。`;
    const legend = Object.keys(counts).map((k, idx) => ({
      label: statusNames[k],
      count: counts[k],
      color: this.data.pieColors[idx]
    }));
    this.setData({
      showChart: true,
      pieLegend: legend,
      chartSummary: summary
    }, () => {
      this.drawPieChart(counts, total);
    });
  },

  safeSystemInfo() {
    try {
      const info = wx.getSystemInfoSync && wx.getSystemInfoSync();
      return info || {};
    } catch (e) {
      console.warn('getSystemInfoSync failed, fallback to empty object', e);
      return {};
    }
  },

  drawPieChart(counts, total) {
    const query = wx.createSelectorQuery();
    query.select('#aiPieCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res || !res[0] || !res[0].node) return;
        const canvas = res[0].node;
        const ctx = canvas.getContext('2d');
        const sys = this.safeSystemInfo();
        const dpr = sys.pixelRatio || 1;
        const width = res[0].width;
        const height = res[0].height;
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        ctx.scale(dpr, dpr);

        const radius = Math.min(width, height) / 2 - 8;
        const centerX = width / 2;
        const centerY = height / 2;

        let startAngle = -Math.PI / 2;
        const statusKeys = [1,2,3,4,5];

        statusKeys.forEach((k, idx) => {
          const value = counts[k] || 0;
          if (value === 0) return;
          const angle = (value / total) * Math.PI * 2;
          const endAngle = startAngle + angle;
          ctx.beginPath();
          ctx.moveTo(centerX, centerY);
          ctx.fillStyle = this.data.pieColors[idx];
          ctx.arc(centerX, centerY, radius, startAngle, endAngle);
          ctx.closePath();
          ctx.fill();
          startAngle = endAngle;
        });

        // 中心白圈
        ctx.beginPath();
        ctx.fillStyle = '#FFFFFF';
        ctx.arc(centerX, centerY, radius * 0.45, 0, Math.PI * 2);
        ctx.fill();

        // 总数文字
        ctx.fillStyle = '#0F6279';
        ctx.font = 'bold 22px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${total}天`, centerX, centerY);

      });
  },

  // 简单 Markdown → HTML，用于 rich-text 展示（支持段落、换行、无序列表）
  formatMarkdown(text) {
    if (!text) return '';
    let html = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // 识别 **加粗** → <strong>加粗</strong>
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

    // 识别图片语法 ![alt](url)
    html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" style="max-width:100%;border-radius:12rpx;margin:6rpx 0;" />');

    const lines = html.split('\n');
    let inList = false;
    const out = [];

    for (let line of lines) {
      const trimmed = line.trim();
      // 标题：# / ## / ### 开头
      const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)/);
      if (headingMatch) {
        if (inList) {
          inList = false;
          out.push('</ul>');
        }
        const level = headingMatch[1].length;
        const content = headingMatch[2];
        const tag = level === 1 ? 'h1' : level === 2 ? 'h2' : 'h3';
        out.push(`<${tag}>` + content + `</${tag}>`);
      } else if (trimmed.startsWith('- ')) {
        if (!inList) {
          inList = true;
          out.push('<ul>');
        }
        out.push('<li>' + trimmed.slice(2) + '</li>');
      } else {
        if (inList) {
          inList = false;
          out.push('</ul>');
        }
        if (trimmed) {
          out.push('<p>' + trimmed + '</p>');
        } else {
          out.push('<br/>');
        }
      }
    }
    if (inList) out.push('</ul>');
    return out.join('');
  },

  questPhone: function () {
    wx.showModal({
      title: '我的功能',
      content: '基于智能体对话，为骨转移癌症患者及其家属提供医学知识解释、病痛缓解指导和情绪支持。',
      showCancel: false
    })
  }

  // 原本的本地打字机效果已由 Agent 流式输出替代，保留 clearTypingTimer 等辅助方法
});

