Page({
  data: {
    // 页面数据
  },

  onLoad: function(options) {
    console.log('AR阅读页面加载');
  },

  onShow: function() {
    console.log('AR阅读页面显示');
  },

  // 开始交互
  startInteraction: function(e) {
    const page = e.currentTarget.dataset.page;
    const type = e.currentTarget.dataset.type;
    console.log('选择页面:', page, '类型:', type);
    const data = wx.getStorageSync('checkpoints') || {};
    data[page-1].completed = true;
    wx.setStorageSync('checkpoints', data);
    // 根据不同类型显示不同提示
    let title = '';
    let url = '';

    switch(type) {
      case 'ar':
        title = `进入AR体验`;
        url = '/subpackages/collection/image-ar/image-ar';
        break;
      case 'quiz':
        title = `进入姿势捕获`;
        url = '/subpackages/collection/image-ar/image-ar';
        break;
      case 'game':
        title = `打开游戏`;
        url = '/subpackages/collection/image-ar/image-ar';
        break;
    }

    // 显示页面选择提示
    wx.showToast({
      title: title,
      icon: 'none',
      duration: 2000
    });

    // 延迟跳转到对应页面
    setTimeout(() => {
      wx.navigateTo({
        url: url,
        success: function() {
          console.log('跳转成功');
        },
        fail: function(err) {
          console.error('跳转失败', err);
          wx.showToast({
            title: '跳转失败',
            icon: 'none'
          });
        }
      });
    }, 1000);
  }
});
