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
                pattern:"MMM dd, yyyy"
              
            });

            return oDateFormat.format(oDate);
        },

        formatDateTime:function(rawDateTime){
            if(!rawDateTime){
                return;
            }
            var oDate = new Date(rawDateTime);
            var oDateTimeFormat = DateFormat.getDateTimeInstance({
                pattern:"dd MMM yyyy HH:mm:ss"
            });

            return oDateTimeFormat.format(oDate);
        }
    }
})