Component({
  properties: {
    current: {
      type: String,
      value: ''
    }
  },

  data: {
    currentKey: '',
    tabList: [
      {
        key: 'read',
        text: 'AR科普',
        iconPath: 'https://test-1381697872.cos.ap-beijing.myqcloud.com/read.png',
        selectedIconPath: 'https://test-1381697872.cos.ap-beijing.myqcloud.com/read-act.png',
        pagePath: '/subpackages/read/read'
      },
      {
        key: 'ai',
        text: 'AI咨询',
        iconPath: 'https://test-1381697872.cos.ap-beijing.myqcloud.com/agent.png',
        selectedIconPath: 'https://test-1381697872.cos.ap-beijing.myqcloud.com/agent-act.png',
        pagePath: '/subpackages/ai-chat/ai'
      },
      {
        key: 'follow',
        text: '每日随访',
        iconPath: 'https://test-1381697872.cos.ap-beijing.myqcloud.com/record.png',
        selectedIconPath: 'https://test-1381697872.cos.ap-beijing.myqcloud.com/record-act.png',
        pagePath: '/subpackages/follow/follow'
      }
    ]
  },

  lifetimes: {
    attached() {
      this.updateCurrent();
    }
  },

  pageLifetimes: {
    show() {
      // 页面显示时更新当前 tab
      this.updateCurrent();
    }
  },

  methods: {
    updateCurrent() {
      // 如果没有传入 current，自动识别当前页面
      if (!this.properties.current) {
        const pages = getCurrentPages();
        const currentPage = pages[pages.length - 1];
        const route = '/' + currentPage.route;

        let currentKey = '';
        if (route.includes('subpackages/read') || route.includes('read')) {
          currentKey = 'read';
        } else if (route.includes('subpackages/ai-chat') || route.includes('ai-chat') || (route.includes('ai') && !route.includes('read'))) {
          currentKey = 'ai';
        } else if (route.includes('subpackages/follow') || route.includes('follow') || route.includes('follow')) {
          currentKey = 'follow';
        } else if (route.includes('index')) {
          currentKey = 'read'; // 首页默认显示第一个 tab
        }

        this.setData({ currentKey });
      } else {
        this.setData({ currentKey: this.properties.current });
      }
    },

    switchTab(e) {
      const { item } = e.currentTarget.dataset;
      const currentPages = getCurrentPages();
      const currentPage = currentPages[currentPages.length - 1];
      const currentRoute = '/' + currentPage.route;

      // 如果点击的是当前页面，不跳转
      if (currentRoute === item.pagePath) {
        return;
      }

      // 更新当前 tab
      this.setData({ currentKey: item.key });

      // 使用 reLaunch 进行 tab 切换，清空页面栈
      wx.reLaunch({
        url: item.pagePath
      });
    }
  }
});

