(function () {
  const prefix = 'am-tracker-beta:';

  function isolatedStorage(name) {
    function keys() {
      const storage = window[name];
      return Array.from({ length: storage.length }, (_, index) => storage.key(index))
        .filter(key => key !== null && key.startsWith(prefix));
    }

    return {
      getItem: key => window[name].getItem(prefix + key),
      setItem: (key, value) => window[name].setItem(prefix + key, value),
      removeItem: key => window[name].removeItem(prefix + key),
      clear: () => keys().forEach(key => window[name].removeItem(key)),
      key: index => keys()[index]?.slice(prefix.length) ?? null,
      get length() { return keys().length; }
    };
  }

  window.AMBetaStorage = {
    localStorage: isolatedStorage('localStorage'),
    sessionStorage: isolatedStorage('sessionStorage'),
    indexedDB: {
      open: (name, ...options) => window.indexedDB.open(prefix + name, ...options),
      deleteDatabase: name => window.indexedDB.deleteDatabase(prefix + name)
    }
  };
})();
