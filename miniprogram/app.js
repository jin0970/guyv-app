// app.js
const { wxLogin, isLoggedIn, getUserInfo } = require('./utils/auth.js');

// 全局兜底：某些设备 / 开发者工具可能返回 null，导致业务侧读取 brand/screenWidth 报错
(() => {
  const fallback = {
    brand: 'unknown',
    model: 'unknown',
    pixelRatio: 1,
    screenWidth: 375,
    screenHeight: 667,
    windowWidth: 375,
    windowHeight: 667,
    platform: 'devtools'
  };
  try {
    const orig = wx.getSystemInfoSync;
    const info = orig && orig();
    if (!info || !info.brand) {
      wx.getSystemInfoSync = () => {
        try {
          const real = orig && orig();
          return Object.assign({}, fallback, real || {});
        } catch (e) {
          return Object.assign({}, fallback);
        }
      };
    }
  } catch (e) {
    wx.getSystemInfoSync = () => Object.assign({}, fallback);
  }
})();

App({
  onLaunch: function () {
    const envID = "cloud1-8gvlotp0dacc9727" // 填入云开发环境ID
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
      // 即使没有云开发，也执行登录（使用备用方案）
      this.initLogin();
    } else {
      // 初始化云开发
      // 云服务器地址配置：env 参数指定云环境ID
      // 云函数会自动路由到对应的云环境，无需手动配置服务器地址
      wx.cloud.init({
        env: envID,        // 云开发环境ID（必填）
        traceUser: true,   // 追踪用户，用于统计分析
        // 可选配置：
        // endpoint: "https://api.weixin.qq.com",  // 自定义服务器地址（通常不需要）
        // timeout: 60000,                          // 超时时间（毫秒）
      });
      
      // wx.cloud.init 是同步的，可以直接执行登录
      // 使用 setTimeout 确保云开发完全初始化
      setTimeout(() => {
        this.initLogin();
      }, 100);
    }

    this.globalData = {
      userInfo: null,
      isLoggedIn: false
    };
  },

  // 初始化登录
  initLogin: function() {
    // 检查是否已登录
    if (isLoggedIn()) {
      const userInfo = getUserInfo();
      this.globalData.userInfo = userInfo;
      this.globalData.isLoggedIn = true;
      console.log('用户已登录:', userInfo);
      return;
    }

    // 执行登录
    console.log('开始自动登录...');
    wxLogin()
      .then((userInfo) => {
        this.globalData.userInfo = userInfo;
        this.globalData.isLoggedIn = true;
        console.log('自动登录成功:', userInfo);
      })
      .catch((err) => {
        console.error('自动登录失败:', err);
        // 登录失败不影响小程序启动，可以稍后重试
        this.globalData.isLoggedIn = false;
      });
  }
});



