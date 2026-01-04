/**
 * 微信登录工具函数
 */

// 获取用户登录信息
function getUserInfo() {
  try {
    const userInfo = wx.getStorageSync('userInfo');
    if (userInfo) {
      return JSON.parse(userInfo);
    }
    return null;
  } catch (e) {
    console.error('获取用户信息失败:', e);
    return null;
  }
}

// 保存用户信息
function saveUserInfo(userInfo) {
  try {
    wx.setStorageSync('userInfo', JSON.stringify(userInfo));
    return true;
  } catch (e) {
    console.error('保存用户信息失败:', e);
    return false;
  }
}

// 清除用户信息
function clearUserInfo() {
  try {
    wx.removeStorageSync('userInfo');
    return true;
  } catch (e) {
    console.error('清除用户信息失败:', e);
    return false;
  }
}

// 检查是否已登录
function isLoggedIn() {
  const userInfo = getUserInfo();
  return userInfo && userInfo.openid;
}

// 微信登录
function wxLogin() {
  return new Promise((resolve, reject) => {
    // 1. 调用 wx.login 获取 code
    wx.login({
      success: (res) => {
        if (res.code) {
          // 2. 尝试调用云函数获取 openid
          if (wx.cloud && wx.cloud.callFunction) {
            wx.cloud.callFunction({
              name: 'getopenid',
              data: {
              },
              success: (cloudRes) => {
                if (cloudRes.result && cloudRes.result.openid) {
                  const userInfo = {
                    openid: cloudRes.result.openid,
                    loginTime: new Date().getTime()
                  };
                  saveUserInfo(userInfo);
                  resolve(userInfo);
                } else {
                  // 云函数返回格式不符合预期，使用备用方案
                  console.warn('云函数返回格式不符合预期，使用备用方案');
                  useFallbackLogin(res.code, resolve);
                }
              },
              fail: (err) => {
                console.warn('调用云函数失败，使用备用方案:', err);
                // 备用方案：使用 code 作为临时标识
                useFallbackLogin(res.code, resolve);
              }
            });
          } else {
            // 没有云开发能力，使用备用方案
            console.warn('未启用云开发，使用备用方案');
            useFallbackLogin(res.code, resolve);
          }
        } else {
          reject(new Error('获取 code 失败'));
        }
      },
      fail: (err) => {
        console.error('wx.login 失败:', err);
        reject(err);
      }
    });
  });
}

// 备用登录方案：使用 code 作为临时标识
function useFallbackLogin(code, resolve) {
  // 生成一个基于 code 和时间戳的唯一标识
  const uniqueId = `user_${code}_${Date.now()}`;
  const userInfo = {
    openid: uniqueId,
    loginTime: new Date().getTime(),
    isTemporary: true
  };
  saveUserInfo(userInfo);
  resolve(userInfo);
}

// 获取用户 openid（如果未登录则先登录）
async function getOpenId() {
  if (isLoggedIn()) {
    const userInfo = getUserInfo();
    return userInfo.openid;
  } else {
    try {
      const userInfo = await wxLogin();
      return userInfo.openid;
    } catch (e) {
      console.error('登录失败:', e);
      return null;
    }
  }
}

// 导出函数（支持 CommonJS）
module.exports = {
  getUserInfo,
  saveUserInfo,
  clearUserInfo,
  isLoggedIn,
  wxLogin,
  getOpenId
};
