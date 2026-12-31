// Lets the dashboard, which frames the store from another origin, show the current page and navigate.
(() => {
  if (window.parent === window || !window.navigation) return;

  const send = (message) =>
    window.parent.postMessage({ source: "store-preview", ...message }, "*");

  const reportPage = () =>
    send({
      type: "page",
      path: location.pathname + location.search + location.hash,
      canGoBack: navigation.canGoBack,
      canGoForward: navigation.canGoForward,
    });

  const commands = {
    back: () => navigation.canGoBack && navigation.back(),
    forward: () => navigation.canGoForward && navigation.forward(),
    reload: () => location.reload(),
    navigate: ({ path }) => {
      const url = new URL(path, location.origin);
      if (url.origin === location.origin) location.assign(url);
    },
  };

  window.addEventListener("message", ({ source, data }) => {
    if (source !== window.parent || data?.source !== "store-dashboard") return;
    if (Object.hasOwn(commands, data.type)) commands[data.type](data);
  });
  navigation.addEventListener("currententrychange", reportPage);
  window.addEventListener("pageshow", reportPage);
  window.addEventListener("pagehide", () => send({ type: "leaving" }));
  reportPage();
})();
