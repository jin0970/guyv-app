const { isLoggedIn, getUserInfo } = require('../../utils/auth.js');

Page({
  data: {
    // 当前日期
    currentDate: '',
    currentMonth: 12,
    currentYear: 2025,
    currentDay: 14,
    // 标签页
    activeTab: 'month', // 'month' 或 'diary'
    // 日历相关
    displayYear: 2025,
    displayMonth: 12,
    weekdays: ['日', '一', '二', '三', '四', '五', '六'],
    calendarDays: [],
    // Agent botId
    botId: 'ibot-scfhelloworld-cmk6pec267',
    // 日记条目
    diaryEntries: [
    ],
    // 日期记录数据（用于日历显示表情）
    dateRecords: {},
    // 当前选中的日期（用于日历视图）
    selectedDate: '',
    // 当前选中的日期字符串（用于显示）
    selectedDateStr: '',
    // 月报扇形图
    showPieChart: false,
    pieLegend: [],
    pieColors: ['#24BCC2', '#7FD3F4', '#FFA940', '#FF7875', '#9E7AEF'],
    pieImagePath: '',
    pieSummaryText: '',
    pendingNavigate: false,
    pendingSummary: ''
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

  onLoad: function(options) {
    this.initDate();
    this.loadUserStatusRecords();
  },

  onShow: function() {
    // 每次显示页面时重新加载用户状态记录
    this.loadUserStatusRecords();
  },

  // 加载用户状态记录
  loadUserStatusRecords: async function() {
    if (!isLoggedIn()) {
      // 未登录，使用默认数据
      this.setData({
        dateRecords: this.getDefaultDateRecords(),
        diaryEntries: this.getDefaultDiaryEntries()
      }, () => {
        // 数据设置完成后重新生成日历
        this.generateCalendar();
      });
      return;
    }

    const userInfo = getUserInfo();
    const openid = userInfo.openid;

    try {
      // 加载该用户的状态记录
      const records = await wx.cloud.callFunction({
        name: 'mysql', // 云函数名称
        data: {
          action:'queryMonthStatus',
          data:{
            openid:openid,
            year:this.data.displayYear,
            month: this.data.displayMonth
          }
        },
      })
      // 检查返回的数据
      console.log('原始数据:', records.result.list);

      // 找到当日最糟糕的状态，确保 day 是数字类型
      const reduceDailyStatus = Object.values(
        records.result.list.reduce((acc, cur) => {
          // 确保 day 是数字类型
          const day = parseInt(cur.day, 10);
          const day_status = parseInt(cur.day_status, 10);

          if (!acc[day]) {
            acc[day] = { day, day_status }
          } else {
            acc[day].day_status = Math.max(
              acc[day].day_status,
              day_status
            )
          }

          return acc
        }, {})
      )

      console.log('处理后的数据:', reduceDailyStatus);

      // 将数组转换为对象格式
      const dateRecordsObj = reduceDailyStatus.reduce((acc, item) => {
        // 确保 day 是数字，然后格式化为两位数字符串
        const dayNum = parseInt(item.day, 10);
        const dateKey = `${this.data.displayYear}-${String(this.data.displayMonth).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
        acc[dateKey] = {
            status: item.day_status
        };
        return acc;
      }, {});

      console.log('最终的 dateRecords:', dateRecordsObj);


      // 加载当天日记
      const daily_records = await wx.cloud.callFunction({
        name: 'mysql', // 云函数名称
        data: {
          action:'queryDailyRecords',
          data:{
            openid:openid,
            year:this.data.currentYear,
            month: this.data.currentMonth,
            day:this.data.currentDay
          }
        },
      })
      // 检查返回的数据
      console.log('原始数据:', daily_records.result.list);
      const currentDateStr = `${this.data.currentYear}-${String(this.data.currentMonth).padStart(2, '0')}-${String(this.data.currentDay).padStart(2, '0')}`;

      // 先创建基础数据，然后异步生成评论
      const diaryEntries = daily_records.result.list.map(record => {
        const date = new Date(record.createdAt)
        const hourNum = date.getHours()
        const hour = String(hourNum).padStart(2, '0')
        const minute = String(date.getMinutes()).padStart(2, '0')
        const time = `${hour}:${minute}`
        let images =         [
          'https://test-1381697872.cos.ap-beijing.myqcloud.com/record-pic.png',
          'https://test-1381697872.cos.ap-beijing.myqcloud.com/record-pic1.png'
        ]
        if(hourNum >= 8 && hourNum < 18) images =[
          'https://test-1381697872.cos.ap-beijing.myqcloud.com/record-pic2.png',
          'https://test-1381697872.cos.ap-beijing.myqcloud.com/record-pic3.png'
        ]
        return {
          date: currentDateStr, // 添加日期字段
          time: time,
          emoji: record.status,
          title: record.title,
          content: record.idea,
          images: images,
          comment: record.comment || '' // 从数据库读取评论
        }
      })
      this.setData({
        dateRecords: dateRecordsObj,
        diaryEntries: diaryEntries
      }, () => {
        // 数据设置完成后重新生成日历
        this.generateCalendar();
      });
      this.setData({
        dateRecords: dateRecordsObj,
        diaryEntries: diaryEntries
      }, () => {
        // 数据设置完成后重新生成日历
        this.generateCalendar();
      });

      // 转换为日记条目格式
      // const diaryEntries = records.result.list.map(record => ({
      //   time: this.formatTime(record.timestamp),
      //   emoji: record.emoji || '😐',
      //   title: record.name || '',
      //   content: record.feelings || '',
      //   images: record.images || [],
      //   comment: record.comment || ''
      // }));
    //

    } catch (e) {
      console.error('加载状态记录失败:', e);
      // 加载失败，使用默认数据
      this.setData({
        dateRecords: this.getDefaultDateRecords(),
        diaryEntries: this.getDefaultDiaryEntries()
      }, () => {
        // 数据设置完成后重新生成日历
        this.generateCalendar();
      });
    }
  },

  // 格式化时间戳为时间字符串
  formatTime: function(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  },


  onShow: function() {
  },

  // 初始化日期
  initDate: function() {
    const now = new Date();
    const month = now.getMonth() + 1;
    const day = now.getDate();
    const year = now.getFullYear();
    const selectedDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`; // 默认选中当前日期

    this.setData({
      currentDate: `${month}月${day}日`,
      currentYear: year,
      currentMonth: month,
      currentDay: day,
      displayYear: year,
      displayMonth: month,
      selectedDate: selectedDate
    });
  },

  // 生成日历
  generateCalendar: function() {
    const year = this.data.displayYear;
    const month = this.data.displayMonth;
    const firstDay = new Date(year, month - 1, 1);
    const lastDay = new Date(year, month, 0);
    const firstDayWeek = firstDay.getDay();
    const daysInMonth = lastDay.getDate();
    const daysInPrevMonth = new Date(year, month - 1, 0).getDate();

    const calendarDays = [];

    // 上个月的日期
    for (let i = firstDayWeek - 1; i >= 0; i--) {
      const day = daysInPrevMonth - i;
      calendarDays.push({
        day: day,
        date: `${year}-${String(month - 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        isCurrentMonth: false,
        isToday: false,
        hasRecord: false,
        emoji: null
      });
    }

    // 当前月的日期
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const selectedDate = this.data.selectedDate || `${year}-${String(month).padStart(2, '0')}-12`;

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const record = this.data.dateRecords[dateStr];
      const isToday = dateStr === todayStr;
      const isSelected = dateStr === selectedDate && year === this.data.displayYear && month === this.data.displayMonth;

      calendarDays.push({
        day: day,
        date: dateStr,
        isCurrentMonth: true,
        isToday: isToday,
        isSelected: isSelected,
        hasRecord: !!record,
        emoji: record ? record.status : null
      });
    }

    // 下个月的日期（填充到42个格子）
    const remainingDays = 42 - calendarDays.length;
    for (let day = 1; day <= remainingDays; day++) {
      calendarDays.push({
        day: day,
        date: `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        isCurrentMonth: false,
        isToday: false,
        hasRecord: false,
        emoji: null
      });
    }

    this.setData({
      calendarDays: calendarDays
    });
  },

  // 切换标签页
  switchTab: function(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({
      activeTab: tab
    });

    // 如果切换到日记视图，加载今天的日记
    if (tab === 'diary') {
      const today = new Date();
      const year = today.getFullYear();
      const month = today.getMonth() + 1;
      const day = today.getDate();
      const todayStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      this.loadDailyRecords(todayStr);
    }
  },

  // 上一个月
  prevMonth: function() {
    let year = this.data.displayYear;
    let month = this.data.displayMonth;

    if (month === 1) {
      month = 12;
      year--;
    } else {
      month--;
    }

    this.setData({
      displayYear: year,
      displayMonth: month
    });

    // 切换月份后重新加载该月的数据
    this.loadUserStatusRecords();
  },

  // 下一个月
  nextMonth: function() {
    let year = this.data.displayYear;
    let month = this.data.displayMonth;

    if (month === 12) {
      month = 1;
      year++;
    } else {
      month++;
    }

    this.setData({
      displayYear: year,
      displayMonth: month
    });

    // 切换月份后重新加载该月的数据
    this.loadUserStatusRecords();
  },

  // 选择日期
  selectDate: function(e) {
    const date = e.currentTarget.dataset.date;
    this.setData({
      selectedDate: date
    });
    this.generateCalendar();
    // 加载选中日期的日记并切换到日记视图
    this.loadDailyRecords(date);
  },

  // 加载指定日期的日记
  loadDailyRecords: async function(dateStr) {
    // 解析日期字符串，格式：YYYY-MM-DD
    const [year, month, day] = dateStr.split('-').map(Number);

    // 先清空之前的日记数据，确保显示的是当前选中日期的日记
    this.setData({
      diaryEntries: []
    });

    // // 显示加载动画
    // wx.showLoading({
    //   title: '加载中...',
    //   mask: true
    // });

    if (!isLoggedIn()) {
      // 未登录，隐藏加载动画，显示提示
      wx.hideLoading();
      wx.showToast({
        title: '暂无记录',
        icon: 'none',
        duration: 2000
      });
      return;
    }

    const userInfo = getUserInfo();
    const openid = userInfo.openid;

    try {
      // 加载指定日期的日记记录
      const daily_records = await wx.cloud.callFunction({
        name: 'mysql',
        data: {
          action: 'queryDailyRecords',
          data: {
            openid: openid,
            year: year,
            month: month,
            day: day
          }
        },
      });

      console.log('指定日期的日记数据:', daily_records.result.list);

      // 先创建基础数据，然后异步生成评论
      const diaryEntries = daily_records.result.list.map(record => {
        const date = new Date(record.createdAt);
        const hourNum = date.getHours();
        const hour = String(hourNum).padStart(2, '0');
        const minute = String(date.getMinutes()).padStart(2, '0');
        const time = `${hour}:${minute}`;
        let images = record.images;
        if(!images || images.length === 0) {
          images = [
            'https://test-1381697872.cos.ap-beijing.myqcloud.com/record-pic.png',
            'https://test-1381697872.cos.ap-beijing.myqcloud.com/record-pic1.png'
          ]
          if(hourNum >= 8 && hourNum < 18) images =[
            'https://test-1381697872.cos.ap-beijing.myqcloud.com/record-pic2.png',
            'https://test-1381697872.cos.ap-beijing.myqcloud.com/record-pic3.png'
          ]
        }
        return {
          date: dateStr, // 添加日期字段
          time: time,
          emoji: record.status,
          title: record.title,
          content: record.idea,
          images: images,
          comment: record.comment || '' // 从数据库读取评论
        };
      });

      // 隐藏加载动画
      wx.hideLoading();

      // 如果有记录，切换到日记视图
      if (diaryEntries.length > 0) {
        this.setData({
          activeTab: 'diary',
          selectedDate: dateStr,
          diaryEntries: diaryEntries,
          selectedDateStr: dateStr
        });
      } else {
        // 如果没有记录，显示提示，不切换视图
        wx.showToast({
          title: '暂无记录',
          icon: 'none',
          duration: 2000
        });
      }
    } catch (e) {
      console.error('加载日记记录失败:', e);
      // 隐藏加载动画
      wx.hideLoading();
      wx.showToast({
        title: '加载失败',
        icon: 'none',
        duration: 2000
      });
    }
  },

  // 记录现在状态
  onRecordStatus: function() {
    wx.navigateTo({
      url: '/subpackages/follow/record-status'
    });
  },

  // 语音录制
  onVoiceRecord: function() {
    wx.navigateTo({
      url: '/subpackages/follow/record-audio'
    });
  },

  // 添加照片
  onAiStatic: function() {
    const recordsMap = this.data.dateRecords || {};
    const entries = Object.entries(recordsMap); // [dateKey, record]

    if (!entries.length) {
      wx.showToast({
        title: '本月暂无记录',
        icon: 'none',
        duration: 2000
      });
      return;
    }

    const statusNames = {
      1: '很好',
      2: '一般',
      3: '不太好',
      4: '较差',
      5: '很差'
    };
    const dailyLines = [];
    const dailyRaw = [];
    entries.forEach(([dateKey, item]) => {
      const s = parseInt(item.status || item.day_status || item.emoji || item.state, 10);
      if (!isNaN(s) && s >=1 && s <=5) {
        const dateStr = item.date || item.day || dateKey || '';
        dailyLines.push(`${dateStr}: ${statusNames[s] || s}`);
        dailyRaw.push(`${dateStr}:${s}`);
      }
    });

    if (!dailyRaw.length) {
      wx.showToast({
        title: '本月暂无有效记录',
        icon: 'none',
        duration: 2000
      });
      return;
    }

    // 不在 follow 端统计与绘图，直接把每日明细交给 AI 页处理
    this.goToAiChat('', dailyLines.join('\n'), dailyRaw.join(','));
  },

  // 生成 AI 建议（参考 record-status）
  generateAdvice: async function(prompt) {
    if (!wx.cloud?.extend?.AI?.bot || !this.data.botId) return '';
    try {
      const res = await wx.cloud.extend.AI.bot.sendMessage({
        data: {
          botId: this.data.botId,
          msg: prompt,
          history: [],
          stream: false
        }
      });
      const advice = (res?.outputText || res?.text || '').trim();
      return advice || '';
    } catch (e) {
      console.error('生成建议失败:', e);
      return '';
    }
  },

  // 跳转 AI 聊天页面并透传月报
  goToAiChat: function(summaryText = '', dailyText = '', dailyRaw = '') {
    wx.navigateTo({
      url: '/subpackages/ai-chat/ai?from=follow-static',
      success: (res) => {
        if (res.eventChannel) {
          res.eventChannel.emit('monthlyReport', {
            summary: summaryText || '',
            daily: dailyText || '',
            dailyRaw: dailyRaw || ''
          });
        }
      }
    });
  },

  // 关闭扇形图
  closePieChart: function() {
    this.setData({
      showPieChart: false
    });
  },

  drawPieChart: function(counts, total) {
    const query = wx.createSelectorQuery();
    query.select('#pieCanvas')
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

        const radius = Math.min(width, height) / 2 - 10;
        const centerX = width / 2;
        const centerY = height / 2;

        let startAngle = -Math.PI / 2;
        const statusKeys = [1,2,3,4,5];
        const gap = 0.02; // 扇形间隔弧度

        statusKeys.forEach((k, idx) => {
          const value = counts[k] || 0;
          if (value === 0) return;
          const angle = (value / total) * Math.PI * 2;
          const endAngle = startAngle + angle;

          // 绘制扇形
          ctx.beginPath();
          ctx.moveTo(centerX, centerY);

          // 渐变色
          const gradient = ctx.createRadialGradient(centerX, centerY, radius*0.3, centerX, centerY, radius);
          const colors = this.data.pieColors[idx] || ['#4FC3F7','#0288D1'];
          gradient.addColorStop(0, colors[0]);
          gradient.addColorStop(1, colors[1]);
          ctx.fillStyle = gradient;

          ctx.arc(centerX, centerY, radius, startAngle + gap/2, endAngle - gap/2);
          ctx.closePath();
          ctx.fill();

          // 扇形边界白线
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.stroke();

          startAngle = endAngle;
        });

        // 中心半透明白圈 + 阴影
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius * 0.45, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.shadowColor = 'rgba(0,0,0,0.15)';
        ctx.shadowBlur = 6;
        ctx.fill();
        ctx.shadowBlur = 0; // 重置阴影

        // 中心文字
        ctx.fillStyle = '#0F6279';
        ctx.shadowColor = 'rgba(0,0,0,0.2)';
        ctx.shadowBlur = 2;
        ctx.font = 'bold 24px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${total}天`, centerX, centerY - 6);
        ctx.font = 'normal 18px sans-serif';
        ctx.fillText('记录', centerX, centerY + 16);
        ctx.shadowBlur = 0;

        // 导出扇形图为临时路径
        wx.canvasToTempFilePath({
          canvas: canvas,
          success: (r) => {
            this.setData({ pieImagePath: r.tempFilePath });
            if (this.data.pendingNavigate) {
              this.goToAiChat(this.data.pendingSummary, this.data.pendingDailyText);
              this.setData({ pendingNavigate: false, pendingSummary: '', pendingDailyText: '', pendingDailyRaw: '' });
            }
          },
          fail: (e) => {
            console.error('导出扇形图失败:', e);
            if (this.data.pendingNavigate) {
              this.goToAiChat(this.data.pendingSummary, this.data.pendingDailyText);
              this.setData({ pendingNavigate: false, pendingSummary: '', pendingDailyText: '', pendingDailyRaw: '' });
            }
          }
        });
      });
  },


  // 查看日记详情（只读）
  onDiaryCardTap: function(e) {
    const { title, content, emoji, comment, time, date,images } = e.currentTarget.dataset || {};
    console.log(e.currentTarget.dataset)
    const query = [
      'readonly=1',
      `statusName=${title || ''}`,
      `feelings=${content || ''}`,
      `emoji=${emoji || ''}`,
      `comment=${comment || ''}`,
      `time=${time || ''}`,
      `date=${date || ''}`,
      `images=${images || ''}`
    ].join('&');

    wx.navigateTo({
      url: `/subpackages/follow/record-status?${query}`
    });
  }
});
