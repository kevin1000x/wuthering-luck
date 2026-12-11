/** @type {import('next').NextConfig} */
module.exports = {
  devIndicators: false,
  // 在首屏加载前分流旧版链接。Next 会将原查询参数传递到目标页面。
  async redirects() {
    return [{
      source: '/',
      has: [{ type: 'query', key: 'uid' }],
      destination: '/report',
      permanent: false,
    }];
  },
  async rewrites() {
    return { beforeFiles: [{
      source: '/',
      has: [{ type: 'query', key: 'scene', value: '(?<region>jinzhou|xuanfang|lahai|ragunna|septimont)' }],
      destination: '/scene/:region',
    }] };
  },
};
