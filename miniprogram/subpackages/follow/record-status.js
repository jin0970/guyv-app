const {isLoggedIn, wxLogin, getOpenId} = require('../../utils/auth.js');

// Agent botId
const BOT_ID = 'ibot-scfhelloworld-cmk6pec267';

Page({
  data: {
    statusName: '',
    feelings: '',
    selectedEmoji: 1,
    isReadonly: false,
    images: [],
    detailDate: '',
    detailTime: '',
    detailComment: '',
    isLoggedIn: false,
    userInfo: null,
    showLoginModal: false,
    focusStatusName: false, // 状态名称输入框是否获得焦点
    focusFeelings: false // 感受输入框是否获得焦点
  },

  onLoad: function (options) {
    // 检查登录状态（从全局数据或本地存储）
    this.checkLoginStatus();

    const isReadonly = options.readonly === '1';
    const patch = {
      isReadonly
    };

    // 如果有传入的状态名称，可以预填充
    if (options.statusName) {
      patch.statusName = options.statusName;
    }

    // 如果从录音页面返回或详情传参，且有感受文本，自动填充
    if (options.feelings) {
      patch.feelings = decodeURIComponent(options.feelings);
    }

    // 如果传入表情
    if (options.emoji) {
      const parsedEmoji = parseInt(options.emoji, 10);
      if (!isNaN(parsedEmoji)) {
        patch.selectedEmoji = parsedEmoji;
      }
    }

    if (options.date) {
      patch.detailDate = decodeURIComponent(options.date);
    }
    if (options.time) {
      patch.detailTime = decodeURIComponent(options.time);
    }
    if (options.comment) {
      patch.detailComment = decodeURIComponent(options.comment);
    }

    // 处理图片（只读详情展示）
    if (options.images) {
      try {
        const decodedImages = decodeURIComponent(options.images);
        let parsedImages = [];
        if (decodedImages.startsWith('[')) {
          parsedImages = JSON.parse(decodedImages);
        } else if (decodedImages) {
          parsedImages = decodedImages.split(',').filter(Boolean);
        }
        patch.images = parsedImages.slice(0, 2);
      } catch (e) {
        console.error('解析图片参数失败:', e);
      }
    }

    this.setData(patch);
  },

  onShow: function () {
    // 每次显示页面时检查登录状态
    this.checkLoginStatus();
  },

  // 检查登录状态
  checkLoginStatus: function () {
    const loggedIn = isLoggedIn();
    let userInfo = null;
    if (loggedIn) {
      const {getUserInfo} = require('../../utils/auth.js');
      userInfo = getUserInfo();
    }
    this.setData({
      isLoggedIn: loggedIn,
      userInfo: userInfo
    });
  },

  // 微信登录
  onWxLogin: function () {
    wx.showLoading({
      title: '登录中...',
      mask: true
    });

    wxLogin()
      .then((userInfo) => {
        wx.hideLoading();
        this.setData({
          isLoggedIn: true,
          userInfo: userInfo,
          showLoginModal: false
        });
        wx.showToast({
          title: '登录成功',
          icon: 'success',
          duration: 2000
        });
      })
      .catch((err) => {
        wx.hideLoading();
        console.error('登录失败:', err);
        wx.showToast({
          title: '登录失败，请重试',
          icon: 'none',
          duration: 2000
        });
      });
  },

  // 返回
  onBack: function () {
    wx.navigateBack();
  },

  // 状态名称输入
  onStatusNameInput: function (e) {
    if (this.data.isReadonly) return;
    this.setData({
      statusName: e.detail.value
    });
  },

  // 状态名称获得焦点
  onStatusNameFocus: function () {
    if (this.data.isReadonly) return;
    this.setData({
      focusStatusName: true
    });
  },

  // 状态名称失去焦点
  onStatusNameBlur: function () {
    if (this.data.isReadonly) return;
    this.setData({
      focusStatusName: false
    });
  },

  // 感受输入
  onFeelingsInput: function (e) {
    if (this.data.isReadonly) return;
    this.setData({
      feelings: e.detail.value
    });
  },

  // 感受获得焦点
  onFeelingsFocus: function () {
    if (this.data.isReadonly) return;
    this.setData({
      focusFeelings: true
    });
  },

  // 感受失去焦点
  onFeelingsBlur: function () {
    if (this.data.isReadonly) return;
    this.setData({
      focusFeelings: false
    });
  },

  // 选择表情
  selectEmoji: function (e) {
    if (this.data.isReadonly) return;
    const emoji = parseInt(e.currentTarget.dataset.emoji, 10);
    console.log('选中表情:', emoji);
    this.setData({
      selectedEmoji: emoji
    });
  },

  // 撤销
  onUndo: function () {
    wx.showToast({
      title: '撤销功能',
      icon: 'none'
    });
  },

  // 重做
  onRedo: function () {
    wx.showToast({
      title: '重做功能',
      icon: 'none'
    });
  },

  // 相机
  onCamera: function () {
    if (this.data.isReadonly) return;
    const currentImages = this.data.images || [];

    // 如果已经有2张图：只允许选择1张，并替换第二张
    if (currentImages.length >= 2) {
      wx.chooseImage({
        count: 1,
        sizeType: ['compressed'],
        success: async (res) => {
          if (!res.tempFilePaths || !res.tempFilePaths.length) return;
          const filePath = res.tempFilePaths[0];
          const fileSystemManager = wx.getFileSystemManager();

          try {
            wx.showLoading({
              title: '上传中...',
              mask: true
            });

            const base64 = fileSystemManager.readFileSync(filePath, 'base64');
            const result = await wx.cloud.callFunction({
              name: 'upload',
              data: {
                base64: base64
              }
            });

            console.log('上传结果(替换第二张):', result);
            const loc =
              result &&
              result.result &&
              (result.result.location || (result.result.ok && result.result.url));

            wx.hideLoading();

            if (loc) {
              const newImages = [...currentImages];
              newImages[1] = loc; // 替换第二张
              this.setData({images: newImages});
              wx.showToast({
                title: '已替换第2张图片',
                icon: 'success'
              });
            } else {
              wx.showToast({
                title: '上传失败，请重试',
                icon: 'none'
              });
            }
          } catch (err) {
            wx.hideLoading();
            console.error('上传图片失败(替换第二张):', err);
            wx.showToast({
              title: '上传失败',
              icon: 'none'
            });
          }
        }
      });
      return;
    }

    wx.chooseImage({
      count: 2 - currentImages.length,
      sizeType: ['compressed'],
      success: async (res) => {
        try {
          const paths = res.tempFilePaths.slice(0, 2 - currentImages.length);
          const fileSystemManager = wx.getFileSystemManager();
          const uploaded = [];

          wx.showLoading({
            title: '上传中...',
            mask: true
          });

          for (let i = 0; i < paths.length; i++) {
            const filePath = paths[i];
            // 读取为 base64
            const base64 = fileSystemManager.readFileSync(filePath, 'base64');

            const result = await wx.cloud.callFunction({
              name: 'upload',
              data: {
                base64: base64
              }
            });

            console.log('上传结果:', result);
            const loc =
              result &&
              result.result &&
              (result.result.location || (result.result.ok && result.result.url));

            if (loc) {
              uploaded.push(loc);
            }
          }

          wx.hideLoading();

          if (uploaded.length) {
            const finalImages = currentImages.concat(uploaded).slice(0, 2);
            this.setData({
              images: finalImages
            });
            wx.showToast({
              title: `已上传${finalImages.length}张`,
              icon: 'success'
            });
          } else {
            wx.showToast({
              title: '上传失败，请重试',
              icon: 'none'
            });
          }
        } catch (err) {
          wx.hideLoading();
          console.error('上传图片失败:', err);
          wx.showToast({
            title: '上传失败',
            icon: 'none'
          });
        }
      }
    });
  },

  // 删除图片
  onDeleteImage: function (e) {
    if (this.data.isReadonly) return;
    const index = e.currentTarget.dataset.index;
    const images = this.data.images || [];
    if (index == null || index < 0 || index >= images.length) return;

    images.splice(index, 1);
    this.setData({
      images: images
    });
  },

  // 预览图片
  onPreviewImage: function (e) {
    const index = e.currentTarget.dataset.index || 0;
    const images = this.data.images || [];
    if (!images.length) return;

    wx.previewImage({
      current: images[index],
      urls: images
    });
  },

  // 麦克风 - 跳转到录音页面
  onMicrophone: function () {
    if (this.data.isReadonly) return;
    wx.navigateTo({
      url: '/subpackages/follow/record-audio'
    });
  },

  // 设置感受文本（从录音页面返回时调用）
  setFeelingsText: function (text) {
    this.setData({
      feelings: text
    });
  },

// 上传 - 调用 bot 生成状态名称
  onUpload: async function () {
    if (this.data.isReadonly) return;
    const {feelings} = this.data;

    if (!feelings.trim()) {
      wx.showToast({title: '请先输入感受', icon: 'none'});
      return;
    }

    wx.showLoading({
      title: '生成状态名ing',
      mask: true
    });

    try {
      const prompt = `用户输入了以下感受：
${feelings}

请根据用户的感受，生成一个简洁、贴切的状态名称（不超过15个字），只返回状态名称。`;

      const res = await wx.cloud.extend.AI.bot.sendMessage({
        data: {
          botId: BOT_ID,
          msg: prompt,
          history: [],
          stream: true
        }
      });

      if (!res?.textStream) {
        throw new Error('bot 未返回 textStream');
      }

      // ⭐ 核心：不阻塞、不等待 stream 结束
      const statusName = await this.readStreamQuick(res, {
        maxLen: 15,
        maxTime: 5000 // 增加到10秒，确保有足够时间获取完整文本
      });

      wx.hideLoading();

      if (statusName) {
        this.setData({statusName});
        wx.showToast({
          title: '已自动生成状态名称',
          icon: 'success'
        });
      } else {
        wx.showToast({
          title: '生成失败，请重试',
          icon: 'none'
        });
      }
    } catch (err) {
      wx.hideLoading();
      console.error('生成状态名称失败:', err);
      wx.showToast({
        title: '生成失败',
        icon: 'none'
      });
    }
  },

  readStreamQuick: async function (res, {
    maxLen = 15,
    maxTime = 5000
  } = {}) {
    return new Promise((resolve) => {
      let text = ''
      let done = false
      const start = Date.now()

      ;(async () => {
        try {
          for await (const chunk of res.textStream) {
            if (done) return

            if (chunk) {
              text += chunk
              const trimmedText = text.trim()
              const trimmedLength = trimmedText.length
              console.log('收到文本块:', chunk, '当前总长度:', text.length, 'trim后长度:', trimmedLength, '当前文本:', trimmedText)

              // 检查是否达到最大长度（使用 trim 后的长度判断，避免空格影响）
              if (trimmedLength >= maxLen) {
                console.log('达到最大长度，停止读取。最终文本:', trimmedText, '长度:', trimmedLength)
                done = true
                resolve(trimmedText)
                return
              }
            }

            // 检查是否超时（在每次循环后检查，而不是在添加 chunk 后）
            if (Date.now() - start > maxTime) {
              const trimmedText = text.trim()
              const trimmedLength = trimmedText.length
              console.log('超时，停止读取。当前文本:', trimmedText, '长度:', trimmedLength)
              done = true
              resolve(trimmedText)
              return
            }
          }

          // 流结束，返回所有文本
          if (!done) {
            console.log('流结束，返回完整文本:', text.trim(), '长度:', text.trim().length)
            done = true
            resolve(text.trim())
          }
        } catch (e) {
          console.error('读取流时出错:', e)
          if (!done) {
            done = true
            resolve(text.trim())
          }
        }
      })()
    })
  },
  // 创建状态
  onCreateStatus: async function () {
    if (this.data.isReadonly) return;
    const {statusName, feelings, selectedEmoji, isLoggedIn, images} = this.data;

    // 检查登录状态（小程序启动时应该已经登录了）
    if (!isLoggedIn) {
      // 如果未登录，尝试重新登录
      wx.showLoading({
        title: '登录中...',
        mask: true
      });

      try {
        await wxLogin();
        this.setData({
          isLoggedIn: true
        });
        wx.hideLoading();
      } catch (err) {
        wx.hideLoading();
        wx.showModal({
          title: '登录失败',
          content: '无法保存状态，请检查网络后重试',
          showCancel: false
        });
        return;
      }
    }

    // 验证必填项
    if (!statusName.trim()) {
      wx.showToast({
        title: '请输入状态名称',
        icon: 'none'
      });
      return;
    }

    if (!feelings.trim()) {
      wx.showToast({
        title: '请输入你的感受',
        icon: 'none'
      });
      return;
    }

    if (!selectedEmoji) {
      wx.showToast({
        title: '请选择一个表情',
        icon: 'none'
      });
      return;
    }

    // 获取用户 openid
    const openid = await getOpenId();
    if (!openid) {
      wx.showToast({
        title: '获取用户信息失败',
        icon: 'none'
      });
      return;
    }

    // 显示加载提示
    wx.showLoading({
      title: '生成评论中...',
      mask: true
    });

    try {
      // 获取当前日期信息
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth() + 1;
      const day = now.getDate();
      const createTime = now.getTime();

      // 调用 agent 生成评论
      let comment = '';
      try {
        const statusText = ['很好', '一般', '不太好', '较差', '很差'][selectedEmoji - 1] || '一般';
        const prompt = `用户记录了一条日记：
标题：${statusName}
内容：${feelings}
状态：${statusText}

请作为骨鸽医生，用温暖、鼓励的语气给用户一个简短的回复（不超过50字），要体现理解和关怀。`;

        console.log('调用 bot 生成评论，botId:', BOT_ID);
        console.log('提示词:', prompt);

        const res = await wx.cloud.extend.AI.bot.sendMessage({
          data: {
            botId: BOT_ID,
            msg: prompt,
            history: [],
            stream: true
          }
        });

        if (!res?.textStream) {
          throw new Error('bot 未返回 textStream');
        }

        // 使用 readStreamQuick 读取流
        comment = await this.readStreamQuick(res, {
          maxLen: 50,   // 最多50字
          maxTime: 10000 // 超时4秒
        });

        // 如果生成为空，使用默认评论
        if (!comment) {
          const defaultComments = [
            "你现在的状态还算平稳，能认真感受和记录自己的情况，本身就是在好好照顾自己。",
            "我能理解这些不舒服会让你有点烦和累，但它们并不代表你做得不够好。",
            "这样的感受确实不容易承受，辛苦你了，请允许自己慢下来，不必强撑。",
            "你已经坚持了很久，感到脆弱是很正常的，这并不说明你变差了。",
            "我知道现在一定很难受，但请记住，你的痛苦是被看见、被理解的，我们会陪你一起走过。"
          ];
          comment = defaultComments[selectedEmoji - 1] || defaultComments[0];
        }

        console.log('生成的评论:', comment);
      } catch (e) {
        console.error('生成评论失败:', e);
        const defaultComments = [
          "你现在的状态还算平稳，能认真感受和记录自己的情况，本身就是在好好照顾自己。",
          "我能理解这些不舒服会让你有点烦和累，但它们并不代表你做得不够好。",
          "这样的感受确实不容易承受，辛苦你了，请允许自己慢下来，不必强撑。",
          "你已经坚持了很久，感到脆弱是很正常的，这并不说明你变差了。",
          "我知道现在一定很难受，但请记住，你的痛苦是被看见、被理解的，我们会陪你一起走过。"
        ];
        comment = defaultComments[selectedEmoji - 1] || defaultComments[0];
        console.log('使用默认评论:', comment);
      }

      // 更新加载提示
      wx.showLoading({
        title: '保存中...',
        mask: true
      });

      // 调用云函数保存到数据库（包含生成的评论）
      await wx.cloud.callFunction({
        name: 'mysql',
        data: {
          action: 'insertRecord',
          data: {
            openid: openid,
            year: year,
            month: month,
            day: day,
            status: selectedEmoji, // 表情状态 1-5
            title: statusName, // 状态名称
            idea: feelings, // 感受
            day_status: selectedEmoji, // 当日状态（取最糟糕的状态）
            comment: comment, // 生成的评论
            images: images || []
          }
        }
      });

      // 构建状态数据（用于本地存储）
      const statusData = {
        name: statusName,
        feelings: feelings,
        emoji: selectedEmoji,
        timestamp: createTime,
        date: this.formatDate(now),
        openid: openid
      };

      wx.hideLoading();

      // 显示成功提示
      wx.showToast({
        title: '创建成功',
        icon: 'success',
        duration: 2000
      });

      // 延迟返回上一页
      setTimeout(() => {
        wx.navigateTo({
          url: '/subpackages/follow/follow'
        });
      }, 2000);
    } catch (e) {
      wx.hideLoading();
      console.error('保存状态失败:', e);
      wx.showToast({
        title: '保存失败，请重试',
        icon: 'none',
        duration: 2000
      });
    }
  }
  ,

  // 格式化日期
  formatDate: function (date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
});

