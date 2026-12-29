/* بخش 4 */
global.GeoGlobe = {
init: init,
destroy: destroy,
setLayer: setLayer,
setBorders: setBorders,
setAutoRotate: setAutoRotate,
flyTo: flyTo,
resetView: resetView,
zoomBy: zoomBy,
selectCountryByName: selectCountryByName,
getCountryGeo: getCountryGeo,
selectPin: selectPin,
clearSelection: function () { clearHighlight(); state.dirty = true; },
setContinentFill: setContinentFill,
showTerritory: showTerritory,
clearFill: clearFill,
showRoute: showRoute,
clearRoute: clearRoute,
setWeatherOverlay: setWeatherOverlay,
setWeatherVisible: setWeatherVisible,
getLayerMode: function () { return state.mode; },
setLabels: function (on) { state.labelsOn = !!on; state.dirty = true; if (state.labelContainer) state.labelContainer.style.display = state.labelsOn ? "" : "none"; },
isLabelsOn: function () { return state.labelsOn; }
};
})(window);