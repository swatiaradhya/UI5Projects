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
            var oUSLocale = new Locale("en-US");
            var oDateFormat = DateFormat.getDateInstance({
                pattern:"MMM dd, yyyy",
                UTC:true
            },oUSLocale);

            return oDateFormat.format(oDate);
        }
    }
})