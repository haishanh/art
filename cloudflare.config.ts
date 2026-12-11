import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'art',
    compatibilityDate: '2026-12-09',
    compatibilityFlags: ['nodejs_als'],
    workersDev: true,
    previewUrls: true,
    domains: ['art.haishan.me'],
    env: {
      ASSETS: bindings.assets(),
      DB: bindings.d1({
        id: 'ac34e076-b35e-41f4-aea4-276503e748b7',
        name: 'art-db'
      }),
      IMAGES: bindings.r2({
        name: 'art-images'
      }),
      ADMIN_PASSWORD: bindings.secret()
    }
  }
});
