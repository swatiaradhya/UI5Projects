sap.ui.define([
    "sap/ui/core/mvc/Controller"
], (Controller) => {
    "use strict";

    return Controller.extend("com.sap.attmodule.empatt.controller.Employee", {
        onInit() {
            console.log("inside");
        },

        onListItemPress: function (oEvent) {
            const sTargetId = oEvent.getParameter("listItem").data("to");
            const oSplitContainer = this.byId("SplitCont");
            const oTargetView = this.byId(sTargetId);

            oSplitContainer.toDetail(oTargetView);
        }
    });
});