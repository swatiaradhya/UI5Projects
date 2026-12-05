sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "com/sap/attmodule/empatt/controller/CommonFunctions.controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/unified/DateRange",
    "sap/ui/core/format/DateFormat",
    "sap/m/MessageToast",
    "sap/ui/core/BusyIndicator"
], (Controller,CommonFunctions,JSONModel,DateRange,DateFormat,MessageToast,BusyIndicator) => {
    "use strict";

    return Controller.extend("com.sap.attmodule.empatt.controller.EmployeeAttPage", {
        onInit() {

            var oTimeSheetModel = new JSONModel({
                Date:"",
                CheckIntime:"",
                CheckOutTime:"",
                HoursWorked:"",
                Status:""
            });

            this.getView().setModel(oTimeSheetModel,"timesheetModel");

            var oCal = this.byId("weeklyCalendar");

            // Programmatically select today's date on load
            oCal.removeAllSelectedDates();
            oCal.addSelectedDate(new DateRange({
                startDate: new Date()
            }));
            
        },

        // on click of date
        onDateSelect:function(oEvent){
            var selectedDate = oEvent.getSource().getSelectedDates();
            console.log("selectedDate",selectedDate);
            var oTimesheetModel = this.getView().getModel("timesheetModel");

             // wipes previous values
            oTimesheetModel.setData({});


             if (selectedDate.length > 0) {
                var oSelectedDate = selectedDate[0].getStartDate();
                console.log("oSelectedDate",oSelectedDate);
                // Format date as yyyy-MM-dd (e.g., for filtering a table or OData call)
                var oDateFormat = DateFormat.getDateInstance({ pattern: "yyyy-MM-dd" });
                var sFormattedDate = oDateFormat.format(oSelectedDate);

                MessageToast.show("Selected Date: " + sFormattedDate);
                this._loadAttDataFromDB(sFormattedDate);
            }
        },

        // getting DB values using GET AJAX call
        _loadAttDataFromDB:function(selectedDate){
        
            var oModel = this.getView().getModel("timesheetModel");
            var oDbConfig = CommonFunctions.DBdetails("DailyAttendance");
            var oTable = this.byId("timesheetTable");

            BusyIndicator.show(0);
            // 2. Executing the GET AJAX call
            jQuery.ajax({

                url: oDbConfig.url,
                headers: oDbConfig.headers,
                type: "GET",
                contentType: "application/json",
                dataType: "json",
                 
                success: function (oResponse) {
                    BusyIndicator.hide();
                    var allAttData = oResponse.value || oResponse.data || (Array.isArray(oResponse) ? oResponse : []);
                    console.log("allAttData",allAttData);

                    // Filter only todays punches
                    var selectedDateDetails = allAttData.filter(function (oItem) {
                        
                        console.log("oItem",oItem.Date);
                        if (!oItem.Date) {
                            return false;
                        }

                        var dateFromDB = oItem.Date.split("T")[0];
                        console.log("dateFromDB",dateFromDB,"selectedDate",selectedDate);
                        return dateFromDB === selectedDate;   
                    });

                    console.log("selectedDateDetails.length",selectedDateDetails.length,selectedDateDetails);

                    // checking selected day record
                    if (selectedDateDetails.length === 0) {
                         oTable.unbindItems();
                        return; 
                    }

                    //console.log("selectedDateDetails",selectedDateDetails.PunchIn);
                    // Find Check In ("IN") and Check Out ("OUT") records
                    var oInPunch = selectedDateDetails.find(function (p) { 
                        console.log("oInPunch p.PunchIn",p.PunchIn);
                        return p.PunchIn; 
                    });
                    console.log("oInPunch inside",selectedDateDetails.PunchIn);
                    var oOutPunch = selectedDateDetails.find(function (p) {
                        console.log("oOutPunch p.PunchOut",p.PunchOut);
                        return p.PunchOut; 
                    });
                    console.log("oInPunch",oInPunch.PunchIn);
                    console.log("oOutPunch",oOutPunch.PunchOut);

                    var formattedInTime = this._timeFormat(oInPunch.PunchIn);
                    var formattedOutTime = this._timeFormat(oOutPunch.PunchOut);
                    console.log("formattedInTime",formattedInTime.sLocalTime12,formattedOutTime.sLocalTime12);

                    var workedHours = (formattedOutTime.oDate-formattedInTime.oDate) / (1000*60*60);
                    console.log("workedHours",workedHours);
                     if (workedHours >= 8){
                        oModel.setProperty("/Status", "Present");
                    }else if (workedHours >= 4 && workedHours < 8){
                        oModel.setProperty("/Status", "Half Day");
                    }else{
                        oModel.setProperty("/Status", "Absent");
                    }
                                           
                    oModel.setProperty("/Date", selectedDate);
                    oModel.setProperty("/CheckIntime", formattedInTime.sLocalTime12);
                    oModel.setProperty("/CheckOutTime", formattedOutTime.sLocalTime12);
                    oModel.setProperty("/HoursWorked", Math.round(workedHours) + " h");
                    
                    
                    oModel.refresh(true);

                }.bind(this),
                error: function (oError) {
                    console.error("GET failed:", oError);
                    BusyIndicator.hide();
                    sap.m.MessageBox.error("Failed to get the data. Status: " + oError.status);
                }.bind(this)
            });
        },

        _timeFormat:function(rawTime){

            var aParts = rawTime.split(":");
            var oDate = new Date();
            oDate.setHours(
            parseInt(aParts[0], 10),
            parseInt(aParts[1], 10),
            parseInt(aParts[2] || 0, 10),
            0
            );

            var dFormat = DateFormat.getTimeInstance({ pattern: "hh:mm a" });
            //console.log("dFormat",dFormat);
            var sLocalTime12 = dFormat.format(oDate);
            console.log("sLocalTime12",sLocalTime12);

            return {oDate,sLocalTime12};
        },

    });
});