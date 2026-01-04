Page({
  data: {
    // 页面数据
    pageList: [
      {
        page: 1,
        img: 'https://test-1381697872.cos.ap-beijing.myqcloud.com/page1.png',
        content: '疼痛需要忍着吗？吃止痛药会不会伤身体？',
      },
      {
        page: 2,
        img: 'https://test-1381697872.cos.ap-beijing.myqcloud.com/page2.png',
        content: '我有多处骨转移，可一次性放疗吗？',
      },
      {
        page: 3,
        img: 'https://test-1381697872.cos.ap-beijing.myqcloud.com/page3.png',
        content: '每次放疗的整个流程是怎样的？',
      },
      {
        page: 4,
        img: 'https://test-1381697872.cos.ap-beijing.myqcloud.com/page4.png',
        content: '放疗期间需要停止化疗吗？',
      },
      {
        page: 5,
        img: 'https://test-1381697872.cos.ap-beijing.myqcloud.com/page5.png',
        content: '为什么放疗后出现胸腔牵拉痛，术前却无？',
      },
      {
        page: 6,
        img: 'https://test-1381697872.cos.ap-beijing.myqcloud.com/page6.png',
        content: '为什么放疗技术后我会低烧、全身酸痛？',
      },
      {
        page: 7,
        img: 'https://test-1381697872.cos.ap-beijing.myqcloud.com/page7.png',
        content: '这次放疗结束后，效果能维持多久？',
      },
      {
        page: 8,
        img: 'https://test-1381697872.cos.ap-beijing.myqcloud.com/page8.png',
        content: '骨水泥术后，是否需补充放疗？',
      },


    ]
  },

  onLoad: function (options) {
    console.log('AR阅读页面加载');
  },

  onShow: function () {
    console.log('AR阅读页面显示');
  },

  // 开始交互
  startInteraction: function (e) {
    const page = e.currentTarget.dataset.page;
    const type = e.currentTarget.dataset.type;
    console.log('选择页面:', page, '类型:', type);
    const data = wx.getStorageSync('checkpoints') || {};
    // 确保对应页面的数据对象存在
    if (!data[page - 1]) {
      data[page - 1] = {};
    }
    data[page - 1].completed = true;
    wx.setStorageSync('checkpoints', data);
    // 根据不同类型显示不同提示
    let title = '';
    let url = '';

    switch (type) {
      case 'ar':
        title = `进入AR体验`;
        switch (page) {
          case 1:
            url = '/subpackages/scene/image-ar1/image-ar1';
            break;
          case 3:
            url = '/subpackages/scene/image-ar/image-ar';
            break;
          case 5:
            url = '/subpackages/scene/image-ar2/image-ar2';
            break;
          case 6:
            url = '/subpackages/scene/image-ar3/image-ar3';
            break;
          case 8:
            url = '/subpackages/scene/image-ar4/image-ar4';
            break;
          default:
            url = '/subpackages/scene/image-ar5/image-ar5';
            break;
        }
        break;
      // case 'quiz':
      //   title = `进入姿势捕获`;
      //   url = '/subpackages/collection/cloudar/cloudar';
      //   break;
      // case 'game':
      //   title = `打开游戏`;
      //   url = '/subpackages/collection/image-ar/image-ar';
      //   break;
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
        success: function () {
          console.log('跳转成功');
        },
        fail: function (err) {
          console.error('跳转失败', err);
          wx.showToast({
            title: '跳转失败',
            icon: 'none'
          });
        }
      });
    }, 1000);
  },

  getBook: function () {
    wx.showToast({
      title: '即将上线',
      icon: 'none'
    })
  }
});
