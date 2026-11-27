/* global QUnit */
QUnit.config.autostart = false;

sap.ui.require([
    "com/sap/attmodule/empatt/test/unit/AllTests"
], function () {
    "use strict";

    QUnit.start();
});