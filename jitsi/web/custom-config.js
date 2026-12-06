config.prejoinConfig = {
  enabled: true,
  hideDisplayName: false,
};

config.welcomePage = {
  disabled: false,
};

config.disableDeepLinking = true;
config.deploymentInfo = {
  appName: "XScale Teams",
  description: "Videoconferencia corporativa sobre infraestructura Unifix",
};
config.p2p = {
  enabled: false,
};

config.whiteboard = {
  enabled: true,
};

if (Array.isArray(config.toolbarButtons) && !config.toolbarButtons.includes('whiteboard')) {
  config.toolbarButtons.push('whiteboard');
}
