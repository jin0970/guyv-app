Page({
  data: {
    activeTab: 'medical' // 默认显示医疗资源
  },
  
  onLoad: function () {
    this.initCheckpoints();
  },

  // 切换标签页
  switchTab: function(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({
      activeTab: tab
    });
  },

  // 初始化2打卡点
  initCheckpoints: function () {
    const cached = wx.getStorageSync('checkpoints');
    if (Array.isArray(cached) && cached.length) {
      return;
    }
    const checkpoints = [];
    const titles = [
      '问题A', '问题B', '问题C', '问题D', '问题E',
      '问题F', '问题G', '问题H', '问题I', '问题J'
    ];
    const positions = [
      [130, 280],[420, 350],[380, 600],[160, 690],[270, 850],
      [480, 1000],[260, 1100],[195, 1300],[470, 1410],[580, 1410]
    ]

    for (let i = 0; i < 10; i++) {
      let completed = false
      checkpoints.push({
        id: i + 1,
        title: titles[i] || `学习点${i + 1}`,
        desc: `第${i + 1}个学习任务`,
        completed: completed,
        completedTime: null,
        pos: positions[i]
      });
    }

    wx.setStorageSync('checkpoints', checkpoints);
  },
});
