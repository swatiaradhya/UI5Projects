sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/Fragment",
    "sap/ui/core/format/DateFormat",
    "sap/m/MessageBox"
], (Controller,JSONModel,Fragment,DateFormat,MessageBox) => {
    "use strict";

    return Controller.extend("com.sap.attmodule.empatt.controller.CommonFunctions", {
    
        // function for CRUD operations
        DBdetails:function(tableName){
            return{
                url: "https://rest.kalpavrikshatechnologies.com/RawAttendance" + tableName,
                headers:{
                    name:"$2a$12$LC.eHGIEwcbEWhpi9gEA.umh8Psgnlva2aGfFlZLuMtPFjrMDwSui",
                    password:"$2a$12$By8zKifvRcfxTbabZJ5ssOsheOLdAxA2p6/pdaNvv1xy1aHucPm0u"
                }
            };
        }

    });
});