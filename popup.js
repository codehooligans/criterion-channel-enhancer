const TOGGLE_KEYS = ['linkDirector', 'linkYear', 'linkCountry', 'linkActors', 'showGenres'];

const DEFAULTS = {
  linkDirector: true,
  linkYear: true,
  linkCountry: true,
  linkActors: true,
  showGenres: false,
  tmdbApiKey: '',
};

chrome.storage.sync.get(DEFAULTS, (settings) => {
  for (const key of TOGGLE_KEYS) {
    const el = document.getElementById(key);
    el.checked = settings[key];
    el.addEventListener('change', () => {
      chrome.storage.sync.set({ [key]: el.checked });
    });
  }

  const apiKeyInput = document.getElementById('tmdbApiKey');
  apiKeyInput.value = settings.tmdbApiKey;
  apiKeyInput.addEventListener('change', () => {
    chrome.storage.sync.set({ tmdbApiKey: apiKeyInput.value.trim() });
  });
});
