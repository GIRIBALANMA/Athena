/**
 * plugins/vision/providers/custom-provider.js
 *
 * Custom function adapter for Athena Vision.
 * Allows users to plug in any custom classifier function, test mock, or
 * proprietary vision inference pipeline.
 */

const { VisionProvider } = require('./base');

class CustomVisionProvider extends VisionProvider {
  /**
   * @param {Function} classifierFn async (crop, intent) => ({ label, x, y, w, h } | null)
   * @param {string} [name='custom']
   */
  constructor(classifierFn, name = 'custom') {
    super(name);
    if (typeof classifierFn !== 'function') {
      throw new TypeError('CustomVisionProvider requires a classifier function: async (crop, intent) => ...');
    }
    this.classifierFn = classifierFn;
  }

  async isAvailable() {
    return true;
  }

  async classify(crop, intent) {
    return await this.classifierFn(crop, intent);
  }

  getStatus() {
    return {
      provider: this.name,
      ready: true,
      custom: true
    };
  }
}

module.exports = { CustomVisionProvider };
