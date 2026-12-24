// OHIF Viewer v3 configuration for MedScript OPD (offline clinic LAN).
// Build OHIF from source (MIT) and serve its static dist/ at the configured
// MEDSCRIPT_OHIF_URL (default http://127.0.0.1:8080).
window.config = {
  routerBasename: '/',
  extensions: [],
  modes: [],
  showWarningAboutFullScreen: false,
  servers: {
    dicomWeb: [
      {
        name: 'MedScript Local Orthanc',
        wadoUriRoot: 'http://127.0.0.1:8042/wado',
        qidoRoot: 'http://127.0.0.1:8042/dicom-web',
        wadoRoot: 'http://127.0.0.1:8042/dicom-web',
        qidoSupportsIncludeField: false,
        supportsReject: false,
        imageRendering: 'wado',
        thumbnailRendering: 'wado',
        enableStudyLazyLoad: true,
        supportsFuzzyMatching: false,
        supportsWildcard: false,
      },
    ],
  },
  hotkeys: {},
};
