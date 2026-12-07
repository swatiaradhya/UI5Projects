sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "com/sap/attmodule/empatt/controller/CommonFunctions.controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/format/DateFormat",
    "sap/m/MessageBox"
], (Controller,CommonFunctions,JSONModel,DateFormat,MessageBox) => {
    "use strict";

    var CalendarDayType = unifiedLibrary.CalendarDayType;

    return Controller.extend("com.sap.attmodule.empatt.controller.EmployeeHomePage", {
        onInit() {
        }
    });
});
    