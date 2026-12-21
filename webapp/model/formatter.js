sap.ui.define([
    "sap/ui/core/format/DateFormat",
    "sap/ui/core/Locale"
], function(DateFormat,Locale){
    "use strict";

    return{
        formatISOdate:function(rawDate){
            if(!rawDate){
                return;
            }

            var oDate = new Date(rawDate);
           // var oUSLocale = new Locale("en-US");
            var oDateFormat = DateFormat.getDateInstance({
                pattern:"MMM dd, yyyy",
                UTC: true
            });

            return oDateFormat.format(oDate);
        },

        formatDateTime:function(rawDateTime){
            console.log("formatter:rawDateTime",rawDateTime);
            if(!rawDateTime){
                return;
            }
            var oDate = new Date(rawDateTime);
            console.log("formatter:oDate",oDate);
            var oDateTimeFormat = DateFormat.getDateTimeInstance({
                pattern:"dd MMM yyyy HH:mm:ss",
                UTC: true
            });

            return oDateTimeFormat.format(oDate);
        }
    }
})