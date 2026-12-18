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
            oRouter.getRoute("RouteEmployeeAttendance").attachPatternMatched(this._onRouteMatched, this);
            

            var attendenceData = new JSONModel({
               calendarData:[],
               allRecords: [],
               employeeId:""
            });

            this.getView().setModel(attendenceData,"attendanceModel");

            // Store an array of records for the table
            var oTimesheetModel = new JSONModel({
                records: []
            });
            this.getView().setModel(oTimesheetModel, "timesheetModel");
            
        },

        _setCurrentWeekCalendar: function () {
            var oCalendar = this.byId("weeklyCalendar");
            if (!oCalendar) {
                return;
            }

            var oToday = new Date();
            var oWeekStart = new Date(oToday);
            console.log("oWeekStart",oWeekStart);

            // Option A: Start the week on Monday (standard work week)
            var iDay = oToday.getDay(); // 0 (Sun) to 6 (Sat)
            console.log("iDay",iDay);
            var iDiffToMonday = (iDay === 0 ? -6 : 1 - iDay);
            console.log("iDiffToMonday",iDiffToMonday);
            oWeekStart.setDate(oToday.getDate() + iDiffToMonday);

            // Display the 7 days of the current week
            oCalendar.setStartDate(oWeekStart);

            // 2. Highlight and select today's date within that week
            oCalendar.removeAllSelectedDates();
            oCalendar.addSelectedDate(new DateRange({
                startDate: oToday
            }));

            this._filterTableForVisibleInterval(oCalendar);
        },

         _onRouteMatched: function (oEvent) {

            var oModel = this.getView().getModel("attendanceModel");
            // extractiong empId from the URL route parameter
            var encodedData = oEvent.getParameter("arguments").empId;
            var empId = encodedData;

            if (encodedData) {
                
                var decoded = decodeURIComponent(encodedData);
                console.log("Complete Employee Row:decoded");
                if(decoded.startsWith("{")){
                    var empData = JSON.parse(decoded);
                    empId = empData.EmployeeID;

                }
            
            console.log("Employee ID:", empId); 
            oModel.setProperty("/employeeId",empId);
            this._setCurrentWeekCalendar();
            //this._loadAttDataFromDB(empId);
            }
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
        _loadAttDataFromDB:function(sEmployeeId,startDate,endDate){
        
            console.log("inside _loadAttDataFromDB",startDate,endDate)
            var that = this;
            var oModel = this.getView().getModel("attendanceModel");
            var oDbConfig = CommonFunctions.DBdetails("DailyAttendance");
            //var sEmployeeId = "EMP001";
            var oTable = this.byId("timesheetTable");
            var oTimesheetModel = this.getView().getModel("timesheetModel");
                    
                    

            BusyIndicator.show(0);
            // 2. Executing the GET AJAX call
            jQuery.ajax({

                url: oDbConfig.url,
                headers: oDbConfig.headers,
                type: "GET",
                contentType: "application/json",
                dataType: "json",
                data: {
                        EmployeeID: sEmployeeId,
                        StartDate: startDate,
                        EndDate: endDate
                    
                },
                 
                success: function (oResponse) {
                    BusyIndicator.hide();
                    var allAttRawData = oResponse.value || oResponse.data || (Array.isArray(oResponse) ? oResponse : []);
                    console.log("allAttRawData",allAttRawData);

                    oModel.setProperty("/allRecords", allAttRawData);
                    // Highlight all dates with DB records on the calendar
                    var aCalendarHighlights = allAttRawData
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


                   
                   
                    var aFilteredRows = allAttRawData
                        // .filter(function (oItem) {
                        //     if (!oItem.Date) {
                        //         return false;
                        //     }
                        //     var sRecordYMD = oItem.Date.split("T")[0];
                        //     return sRecordYMD >= startDate && sRecordYMD <= endDate;
                        // })
                        .map(function (oItem) {
                            var splitDate = oItem.Date.split("T")[0];
                            var oin = new Date(splitDate+"T"+oItem.PunchIn);
                            var oOut = new Date(splitDate+"T"+oItem.PunchOut);
            
                            oin.setSeconds(0, 0);
                            oOut.setSeconds(0, 0);
                            var workedHours = (oOut-oin) / (1000*60*60);
                            
                            console.log("workedHours",workedHours);
                            var displayTime  = that._formatToolTipTime(workedHours);
                            console.log("displayTime",displayTime);

                            return {
                                Date: oItem.Date.split("T")[0],
                                CheckIntime: oItem.PunchIn || "-",
                                CheckOutTime: oItem.PunchOut || "-",
                                HoursWorked: displayTime || "-",
                                Status: oItem.Status || "Present"

                            };
                        });

                    console.log("aFilteredRows",aFilteredRows);
                    oTimesheetModel.setProperty("/records", aFilteredRows);

                    
                    //this._setCurrentWeekCalendar();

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
            var oModel = this.getView().getModel("attendanceModel");
            var empId = oModel.getProperty("/employeeId");
            console.log("inside _filterTableByDateRange:empId",empId);
            this._loadAttDataFromDB(empId,sStartYMD, sEndYMD);
            
        },


         _toYMDString: function (oDate) {
            var sYear = oDate.getFullYear();
            var sMonth = String(oDate.getMonth() + 1).padStart(2, "0");
            var sDay = String(oDate.getDate()).padStart(2, "0");
            return sYear + "-" + sMonth + "-" + sDay;
        },

         _formatToolTipTime:function(WorkedHours){
            const hours = Math.floor(WorkedHours);
            const minutes = Math.round((WorkedHours - hours) * 60);
            console.log("inside _formatToolTipTime",hours,"minutes",minutes);
            var sFormattedAbsentHours = hours + " h " + minutes + " m";

            return sFormattedAbsentHours;
        },

    });
});