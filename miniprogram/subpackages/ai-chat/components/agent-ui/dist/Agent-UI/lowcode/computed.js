import { getWedaAPI } from '@cloudbase/weda-client';
const app = new Proxy({}, { get: function(obj, prop){ const api = getWedaAPI(); return api && api.app && api.app[prop]; }});
const $app = new Proxy({}, { get: function(obj, prop){ return app[prop] }});
const $w = new Proxy({}, { get: function(obj, prop){ const api = getWedaAPI(); return api && api.$w && api.$w[prop]; }});

/*
* 可通过 this.$WEAPPS_COMP.computed.xxx 访问这里定义的计算状态
* 
*/

export default {
  name() { return 'LowCode' }
}