Page({
  data: {
    activeTab: 'medical' // 默认显示医疗资源
  },

  onLoad: function () {

    // 自动跳转到 AR科普页面
    wx.reLaunch({
      url: '/subpackages/read/read'
    });
  },

  // 切换标签页
  switchTab: function(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({
      activeTab: tab
    });
  }
});
