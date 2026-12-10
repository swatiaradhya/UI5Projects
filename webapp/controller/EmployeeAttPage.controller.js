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

            // calling this page router
            var oRouter = this.getOwnerComponent().getRouter();
            console.log("inside EmployeeAttPage");
            oRouter.getRoute("RouteEmployeeAttPage");
            

            var attendenceData = new JSONModel({
               calendarData:[],
               allRecords: []
            });

            this.getView().setModel(attendenceData,"attendanceModel");

            // Store an array of records for the table
            var oTimesheetModel = new JSONModel({
                records: []
            });
            this.getView().setModel(oTimesheetModel, "timesheetModel");
            this._loadAttDataFromDB();
        },

        // Triggered when clicking left (<) or right (>) arrows on the calendar
        onStartDateChange: function (oEvent) {
            var oCalendar = oEvent.getSource();
            // Clear single-day selection so user knows they are viewing the whole week
            oCalendar.removeAllSelectedDates();
            this._filterTableForVisibleInterval(oCalendar);
        },

        // on click of date
        onDateSelect:function(oEvent){
            var selectedDates = oEvent.getSource().getSelectedDates();
            console.log("selectedDates",selectedDates);
            if (selectedDates.length === 0) {
                return;
            }

             var oSelectedDate = selectedDates[0].getStartDate();
             var sYMD = this._toYMDString(oSelectedDate);
           


           // Filter table to just the clicked day
            this._filterTableByDateRange(sYMD, sYMD);
            
        },

        // getting DB values using GET AJAX call
        _loadAttDataFromDB:function(){
        
            var that = this;
            var oModel = this.getView().getModel("attendanceModel");
            var oDbConfig = CommonFunctions.DBdetails("DailyAttendance");
            var sEmployeeId = "EMP001";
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
                    var allAttRawData = oResponse.value || oResponse.data || (Array.isArray(oResponse) ? oResponse : []);
                    console.log("allAttRawData",allAttRawData);

                     // Filter strictly for the logged-in employee
                    var allAttData = allAttRawData.filter(function(oItem){
                        var sRecordEmpId = oItem.EmployeeID;
                        return String(sRecordEmpId).trim() === String(sEmployeeId).trim();
                    })
                    console.log("inside _loadAttDataFromDB Filtered allAttData:", allAttData);


                    oModel.setProperty("/allRecords", allAttData);
                    // Highlight all dates with DB records on the calendar
                    var aCalendarHighlights = allAttData
                        .filter(function (oItem) {
                            return Boolean(oItem.Date);
                        })
                        .map(function (oItem) {
                            return {
                                startDate: this._timeFormat(oItem.Date),
                                type: "Type01",
                                title: oItem.Status || "Attendance Recorded"
                            };
                        }.bind(this));
                    

                    console.log("aCalendarHighlights.length",aCalendarHighlights.length,aCalendarHighlights);
                    oModel.setProperty("/calendarData", aCalendarHighlights);
                    oModel.refresh(true);

                    


                }.bind(this),
                error: function (oError) {
                    console.error("GET failed:", oError);
                    BusyIndicator.hide();
                    sap.m.MessageBox.error("Failed to get the data. Status: " + oError.status);
                }.bind(this)
            });
        },

        _timeFormat:function(DBdateTime){

            if(!DBdateTime){
                return null;
            }
            // Extract YYYY-MM-DD part even if timestamp (e.g., T00:00:00Z) is included
            var aParts = DBdateTime.split("T")[0].split("-");
            //console.log("aParts",aParts);
            return new Date(
                parseInt(aParts[0], 10),
                parseInt(aParts[1], 10) - 1, // Months are 0-indexed in JS
                parseInt(aParts[2], 10)
            );
        },



        // Computes start & end of the visible 7-day strip and filters the table
        _filterTableForVisibleInterval: function (oCalendar) {
            console.log("_filterTableForVisibleInterval oCalendar",oCalendar);
            var oStartDate = oCalendar.getStartDate();
            if (!oStartDate) {
                return;
            }
            var iDays = oCalendar.getDays() || 7;
            var oEndDate = new Date(oStartDate.getTime());
            oEndDate.setDate(oStartDate.getDate() + (iDays - 1));

            var sStartYMD = this._toYMDString(oStartDate);
            var sEndYMD = this._toYMDString(oEndDate);
            console.log("_filterTableForVisibleInterval sStartYMD",sStartYMD);
            console.log("_filterTableForVisibleInterval sEndYMD",sEndYMD);

            this._filterTableByDateRange(sStartYMD, sEndYMD);
        },


         // Filters allRecords where Date is between sStartYMD and sEndYMD (inclusive)
        _filterTableByDateRange: function (sStartYMD, sEndYMD) {
            console.log("_filterTableByDateRange sEndYMD");
            var aAllRecords = this.getView().getModel("attendanceModel").getProperty("/allRecords") || [];
            var oTimesheetModel = this.getView().getModel("timesheetModel");

            console.log("_filterTableByDateRange aAllRecords",aAllRecords);
            var aFilteredRows = aAllRecords
                .filter(function (oItem) {
                    if (!oItem.Date) {
                        return false;
                    }
                    var sRecordYMD = oItem.Date.split("T")[0];
                    return sRecordYMD >= sStartYMD && sRecordYMD <= sEndYMD;
                })
                .map(function (oItem) {
                    return {
                        Date: oItem.Date.split("T")[0],
                        CheckIntime: oItem.PunchIn || "-",
                        CheckOutTime: oItem.PunchOut || "-",
                        HoursWorked: oItem.TotalHoursWorked || "-",
                        Status: oItem.Status || "Present"
                    };
                });

            console.log("_filterTableByDateRange aFilteredRows",aFilteredRows);
            oTimesheetModel.setProperty("/records", aFilteredRows);
        },


         _toYMDString: function (oDate) {
            var sYear = oDate.getFullYear();
            var sMonth = String(oDate.getMonth() + 1).padStart(2, "0");
            var sDay = String(oDate.getDate()).padStart(2, "0");
            return sYear + "-" + sMonth + "-" + sDay;
        }

    });
});