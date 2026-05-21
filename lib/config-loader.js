/**
 * WebShot Pro - Config Loader
 * Remote config with cache and fallback
 */

class ConfigLoader {
  constructor(options = {}) {
    this.endpoint = options.endpoint || 'https://nayem.net/webshot/config.json';
    this.cacheKey = options.cacheKey || 'remoteConfig';
    this.fetchTimeKey = options.fetchTimeKey || 'configFetchedAt';
    this.fetchInterval = options.fetchInterval || 6 * 60 * 60 * 1000;
    this.timeout = options.timeout || 5000;
  }

  async fetchRemoteConfig() {
    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => reject(new Error('Timeout')), this.timeout);
      
      fetch(this.endpoint, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        cache: 'no-store'
      })
        .then(r => {
          clearTimeout(timeoutId);
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json();
        })
        .then(config => {
          this.validateConfig(config);
          resolve(config);
        })
        .catch(error => {
          clearTimeout(timeoutId);
          reject(error);
        });
    });
  }

  validateConfig(config) {
    if (!config || typeof config !== 'object') throw new Error('Invalid config');
    const required = ['killswitch', 'app_name', 'feature_flags'];
    for (const field of required) {
      if (!(field in config)) throw new Error(`Missing ${field}`);
    }
    return true;
  }

  async load() {
    try {
      const stored = await chrome.storage.local.get([this.cacheKey, this.fetchTimeKey]);
      const lastFetch = stored[this.fetchTimeKey] || 0;
      const isCacheStale = Date.now() - lastFetch > this.fetchInterval;
      
      if (!isCacheStale && stored[this.cacheKey]) {
        return stored[this.cacheKey];
      }
      
      const config = await this.fetchRemoteConfig();
      await chrome.storage.local.set({
        [this.cacheKey]: config,
        [this.fetchTimeKey]: Date.now()
      });
      return config;
    } catch (error) {
      console.error('[ConfigLoader]', error);
      const stored = await chrome.storage.local.get(this.cacheKey);
      return stored[this.cacheKey] || this.getDefaults();
    }
  }

  getDefaults() {
    return {
      killswitch: false,
      killswitch_message: 'Extension disabled',
      app_name: 'WebShot Pro',
      version_label: 'v1.0',
      creator_name: 'Nayem',
      developer_company: 'Nayem.net',
      developer_url: 'https://nayem.net',
      support_email: 'support@nayem.net',
      notification: { enabled: false, type: 'banner', title: '', body: '' },
      feature_flags: {
        screenshot: true, recorder: true, presets: true, annotation: true,
        scheduler: true, batch_capture: true, cloud_sync: false
      },
      max_resolution_px: 16000,
      default_scale_factor: 4,
      watermark_text: '',
      changelog_url: 'https://nayem.net/webshot/changelog'
    };
  }
}
