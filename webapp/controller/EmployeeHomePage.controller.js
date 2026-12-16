sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "com/sap/attmodule/empatt/controller/CommonFunctions.controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/Fragment",
    "sap/ui/core/format/DateFormat",
    "sap/m/MessageBox",
    "sap/ui/unified/DateTypeRange",
    "sap/ui/unified/library",
    "sap/ui/core/BusyIndicator",
], (Controller,CommonFunctions,JSONModel,Fragment,DateFormat,MessageBox,DateTypeRange, unifiedLibrary,BusyIndicator) => {
    "use strict";

    var CalendarDayType = unifiedLibrary.CalendarDayType;

    return Controller.extend("com.sap.attmodule.empatt.controller.EmployeeHomePage", {
        onInit() {
    
            var oDBdata = {
                "AttendanceID": "", 
                "EmployeeID": "", 
                "AttendanceDate": "", 
                "PunchDateTime": "", 
                "PunchType": "", 
                "AttendanceMode": "Camera", 
                "Latitude": 0, 
                "Longitude": 0, 
                "LocationAccuracy": 0, 
                "DeviceID": "DEVICE-A1B2C3", 
                "VerificationStatus": "", 
                "FaceVerified": false,
                "EmployeeName":"",
                "JoiningDate":"",

                "CurrentStatus" : "Not Checked In",
                punchCheckIndateTime:"",
                checkInTime: "--:--",
                checkOutTime: "--:--",
                buttonText: "Check In",
                badgeText: "Pending",
                captureBtnText: "Capture Selfie",
                locationText: "Fetching GPS coordinates...",
                photoBase64: null,
                canSubmit:false,
                presentDays:0,
                totalHours:0,
                halfDays:0,
                absentDays:0,
                calendarMonth:"",
                ShiftID: "",
                shiftList: [],

                //face verification
                modelsLoaded: false,
                cameraActive: false,
                isVerifying: false,
                statusMessage: "Loading face recognition models...",
                statusType: "Information",
                storedBase64: "" //employee stored Base64 photo
            };

            //creating model
            this.getView().setModel( new JSONModel(oDBdata),"DBdataModel");
            this._getShiftId();

            
             // calling this page router
            var oRouter = this.getOwnerComponent().getRouter();
            console.log("inside EmployeeHomePage");
            oRouter.getRoute("RouteEmployeeHome").attachPatternMatched(this._onRouteMatched, this);

            // Lock to the current month
            const oNow = new Date();
            this.lockCalendarToMonth(oNow.getFullYear(), oNow.getMonth());

           
            // selfie validation parameters
            this._oMediaStream = null;
            this._oCachedStoredDescriptor = null;
            this._loadFaceApiModels();

            // getting current month to load the calendar
            var oToday = new Date(); //"2026-11-18"
            var monthFormat =DateFormat.getDateInstance({ pattern: "MMMM" })
            var monthName = monthFormat.format(oToday);
            console.log("monthName",monthName);

            var todaysMonth = monthName + " " + oToday.getFullYear()
            var oModel = this.getView().getModel("DBdataModel");
            oModel.setProperty("/calendarMonth", todaysMonth);
            
        },

         _onRouteMatched: function (oEvent) {
            var oModel = this.getView().getModel("DBdataModel");
            // extractiong empId from the URL route parameter
            var encodedData = oEvent.getParameter("arguments").empId;
            var empId = encodedData;

            if (encodedData) {
                
                var decoded = decodeURIComponent(encodedData);
                console.log("Complete Employee Row:decoded",decoded);
                if(decoded.startsWith("{")){
                    var empData = JSON.parse(decoded);
                    empId = empData.EmployeeID;
                    oModel.setProperty("/EmployeeName",empData.EmployeeName);
                    oModel.setProperty("/JoiningDate",empData.JoiningDate);
                    console.log("JoiningDate:",empData.JoiningDate);

                }
           // var oEmpRow = JSON.parse(decodeURIComponent(encodedData));
           
            console.log("Employee ID:", empId);
            oModel.setProperty("/EmployeeID",empId);
            
            this._loadEmpDataFromDB(empId);

            }
        },


        onAttHistoryPress:function(){
            console.log("inside onAttHistoryPress");
            var oModel = this.getView().getModel("DBdataModel");
            var employeeID = oModel.getProperty("/EmployeeID");
            console.log("employeeID",employeeID);
            this.getOwnerComponent().getRouter().navTo("RouteEmployeeAttendance",{empId:employeeID});
        },

        onApplyCorrectionPress:function(){
            console.log("inside onApplyCorrectionPress");
            var oModel = this.getView().getModel("DBdataModel");
            var employeeID = oModel.getProperty("/EmployeeID");
            console.log("employeeID",employeeID);
            this.getOwnerComponent().getRouter().navTo("RouteApplyCorrection",{empId:employeeID});
        },
       
        // calculating attendance summary for onemonth
        loadMonthAttendance: function (iYear, iMonth) {
            var oModel = this.getView().getModel("DBdataModel");
            var sEmployeeId = oModel.getProperty("/EmployeeID");
            console.log("inside loadMonthAttendance sEmployeeId",sEmployeeId);
            // calculate first day (00:00:00) and last day (23:59:59) of the month
            // javascript Date months are 0-indexed (0 = Jan, 10 = Nov)
            //get joining date and compare with current year month & date
            var joiningDate = oModel.getProperty("/JoiningDate");
            var splitDate = joiningDate.split("T")[0].split("-");
            console.log("loadMonthAttendance:splitDate",splitDate);
            //converting into local time format
            var oJoiningDate = new Date(Date.UTC(Number(splitDate[0]), Number(splitDate[1])-1, Number(splitDate[2]), 0, 0, 0, 0));
            console.log("oJoiningDate",oJoiningDate);

            var oStartDate =  new Date(Date.UTC(iYear, iMonth - 1, 1, 0, 0, 0, 0));
            var oEndDate = new Date(Date.UTC(iYear, iMonth, 0, 23, 59, 59, 999));
            console.log(" inside loadMonthAttendance oStartDate",oStartDate);
            console.log("inside loadMonthAttendance oEndDate",oEndDate);

            //compare joining date with current months starting date
            if(oJoiningDate > oStartDate){
                console.log("start from joining date");
                oStartDate = oJoiningDate;
            }

            var sStart = oStartDate.toISOString(); // "2026-12-01T00:00:00.000Z"
            var sEnd = oEndDate.toISOString();     // "2026-12-31T23:59:59.999Z"

            var oDbConfig = CommonFunctions.DBdetails("DailyAttendance");
            //console.log("oDbConfig",oDbConfig);

            jQuery.ajax({
               
                url: oDbConfig.url,
                headers: oDbConfig.headers,
                type: "GET",
                contentType: "application/json",
                data: {
                    
                        EmployeeID: sEmployeeId
                    
                },
                success: function (oResponse) {
                    var aRawMonthlyPunches = oResponse.value || oResponse.data || (Array.isArray(oResponse) ? oResponse : []);
                    console.log("Monthly Attendance Records:", aRawMonthlyPunches);

                    // Filter strictly for the logged-in employee
                    // var aMonthlyPunches = aRawMonthlyPunches.filter(function(oItem){
                    //     var sRecordEmpId = oItem.EmployeeID;
                    //     return String(sRecordEmpId).trim() === String(sEmployeeId).trim();
                    // })
                    // console.log("inside loadMonthAttendance Filtered aMonthlyPunches:", aMonthlyPunches);
                   
                     // Filter records matching the selected month
                    var aFilteredRows = aRawMonthlyPunches.filter(function (oRow) {
                        return oRow.Date && oRow.Date >= sStart && oRow.Date <= sEnd;
                    });

                    console.log("Filtered Monthly Rows:", aFilteredRows);
                    var aHolidays = ["2026-12-25"];      
                    this._calculateAttendanceSummary(iYear, iMonth,aFilteredRows,aHolidays,oJoiningDate);

                }.bind(this),
                error: function (oError) {
                    console.error("Failed to load monthly attendance:", oError.responseText);
                }
            });
        },

        // getting DB values using GET AJAX call
        _loadEmpDataFromDB:function(empId){
        
            var oModel = this.getView().getModel("DBdataModel");
            //console.log("_loadEmpDataFromDB",oModel.getProperty("/buttonText"));

            var sEmployeeId = empId; //oModel.getProperty("/EmployeeID");
            console.log("inside _loadEmpDataFromDB sEmployeeId",sEmployeeId);

            var oDbConfig = CommonFunctions.DBdetails("RawAttendance");
            //console.log("_loadEmpDataFromDB oDbConfig",oDbConfig);
            // 2. Executing the GET AJAX call
            jQuery.ajax({

                url: oDbConfig.url,
                headers: oDbConfig.headers,
                type: "GET",
                contentType: "application/json",
                dataType: "json",
                data: {
                        EmployeeID: sEmployeeId     
                },
                 
                success: function (oResponse) {

                    var oToday = new Date();
                    this.loadMonthAttendance(oToday.getFullYear(), oToday.getMonth() + 1);
                   
                    var rawData = oResponse.value || oResponse.data || (Array.isArray(oResponse) ? oResponse : []);
                    console.log("rawData",rawData);

                    // Filter strictly for the logged-in employee
                    // var aAllPunches = rawData.filter(function(oItem){
                    //     var sRecordEmpId = oItem.EmployeeID;
                    //     return String(sRecordEmpId).trim() === String(sEmployeeId).trim();
                    // })
                    //console.log("Filtered rawData:", rawData);
                    var oNow = new Date(); //"2026-11-18"
                    var todayDate = String(oNow.getFullYear())+"-"+String(oNow.getMonth()+1).padStart(2, "0")+"-"+String(oNow.getDate()).padStart(2, "0");
                    console.log("todayDate",todayDate);

                    // Filter only todays punches
                    var aTodayPunches = rawData.filter(function (oItem) {
                        
                        //console.log("oItem",oItem.AttendanceDate);
                        if (!oItem.AttendanceDate) {
                            return false;
                        }

                        var dateFromDB = oItem.AttendanceDate.split("T")[0];
                        //console.log("dateFromDB",dateFromDB);
                        return dateFromDB === todayDate;   
                    });

                    console.log("aTodayPunches.length",aTodayPunches.length);

                    // checking todays punches
                     if (aTodayPunches.length === 0) {
                        return; // Keeping the default "Not Checked In"
                    }

                    
                    // Find Check In ("IN") and Check Out ("OUT") records
                    var oInPunch = aTodayPunches.find(function (p) { 
                        console.log("oInPunch p.PunchType",p.PunchType);
                        return p.PunchType === "Check In"; 
                    });
                    var oOutPunch = aTodayPunches.find(function (p) {
                        console.log("oOutPunch p.PunchType",p.PunchType);
                        return p.PunchType === "Check Out"; 
                    });
                    console.log("oInPunch",oInPunch);
                    console.log("oOutPunch",oOutPunch);

                    var dFormat = DateFormat.getTimeInstance({ pattern: "hh:mm a" });

                    if (oInPunch && oInPunch.PunchDateTime) {
                        console.log("inside oInPunch timeFromDB",oInPunch.PunchDateTime);
                        var oDate = new Date(oInPunch.PunchDateTime);
                        console.log("oDate",oDate);

                        var sLocalTime12 = dFormat.format(oDate,true);
                        console.log("sLocalTime12",sLocalTime12);

                        //converting dateTime into DB accepting values
                        var timeFromDB = oInPunch.PunchDateTime.slice(0, 19).replace("T", " ");
                        console.log("timeFromDB",timeFromDB);
                   
                        oModel.setProperty("/CurrentStatus", "Checked In");
                        oModel.setProperty("/punchCheckIndateTime",timeFromDB);
                        oModel.setProperty("/checkInTime",sLocalTime12);
                        oModel.setProperty("/buttonText", "Check Out");
                        oModel.setProperty("/badgeText", "Active");
                    }

                    if (oOutPunch && oOutPunch.PunchDateTime) {
                        console.log("inside oOutPunch timeFromDB",oOutPunch.PunchDateTime);
                        var oOutDate = new Date(oOutPunch.PunchDateTime);
                        console.log("oOutDate",oOutDate);

                        var OutLocalTime12 = dFormat.format(oOutDate,true);
                        console.log("OutLocalTime12",OutLocalTime12);

                        oModel.setProperty("/CurrentStatus", "Checked Out");
                        oModel.setProperty("/checkOutTime", OutLocalTime12);
                        oModel.setProperty("/buttonText", "Completed");
                        oModel.setProperty("/badgeText", "Submitted");

                       
                    }

                    oModel.refresh(true);


                }.bind(this),
                error: function (oError) {
                    console.error("GET failed:", oError);
                    sap.m.MessageBox.error("Failed to get the data. Status: " + oError.status);
                }.bind(this)
            });
        },

        // calculate emp one month attendance summary
        _calculateAttendanceSummary:function(iYear,iMonth,monthlyRows,aDeclaredHolidays,joiningDate){
            var oModel = this.getView().getModel("DBdataModel");
            var presentDays = 0;
            var halfDays = 0;
            var totaWorkedHours = 0;

            var oCalendar = this.byId("attendanceCalendar");
            if (oCalendar) {
                oCalendar.destroySpecialDates();
            }

            var oAttendedDatesMap = {};
            var absentTimeMap = {};
            var that = this;
            monthlyRows.forEach(function (oRows){ 
                var splitDate = (oRows.Date).split("T")[0];
                //console.log("splitDate",splitDate);
                console.log("oRows.PunchIn",oRows.PunchIn,oRows.PunchOut);
                if((oRows.PunchIn) && (oRows.PunchOut)){
                    var oin = new Date(splitDate+"T"+oRows.PunchIn);
                    console.log("monthlyRows oin",oin);
                    var sDateKey = oin.getFullYear() + "-" +
                    String(oin.getMonth() + 1).padStart(2, "0") + "-" +
                    String(oin.getDate()).padStart(2, "0");


                    var oOut = new Date(splitDate+"T"+oRows.PunchOut);
                    console.log("_calculateAttendanceSummary oin",oin);
                    console.log("_calculateAttendanceSummary oOut",oOut);

                    //Striping seconds and milliseconds so only hours and minutes are compared
                    oin.setSeconds(0, 0);
                    oOut.setSeconds(0, 0);
                    var workedHours = (oOut-oin) / (1000*60*60);
                    
                    console.log("_calculateAttendanceSummary workedHours",workedHours);
                    var displayTime  = that._formatToolTipTime(workedHours);
                    console.log("displayTime",displayTime);

                    if (workedHours >= 8){
                        presentDays++;
                        oAttendedDatesMap[sDateKey] = "Present";

                        
                        if (oCalendar) {
                            oCalendar.addSpecialDate(new DateTypeRange({
                                startDate: oin,
                                type: CalendarDayType.Type08, // Green
                                tooltip: "Present (" + displayTime + ")"
                            }));
                        }

                    }else if (workedHours >= 4 && workedHours < 8){
                        console.log("inside half day workedHours",workedHours);
                        halfDays++;
                        oAttendedDatesMap[sDateKey] = "HalfDay";

                          if (oCalendar) {
                            console.log("inside half day oin",oin);
 
                            oCalendar.addSpecialDate(new DateTypeRange({
                                startDate: oin,
                                type: CalendarDayType.Type02, // Orange
                                tooltip: "Half Day (" + displayTime + ")"
                            }));
                        }
                    }else{
                        console.log("inside the work hour which is not full day,half day but employee logged in and logged out");
                        absentTimeMap[sDateKey] = workedHours;
                    }

                    if (workedHours > 0){
                        totaWorkedHours = totaWorkedHours + workedHours;
                    }
                }
                else if(oRows.PunchIn && !oRows.PunchOut){ //means emp logged in and still working
                    presentDays++;
                    oAttendedDatesMap[sDateKey] = "Present";

                    if (oCalendar) {
                        oCalendar.addSpecialDate(new DateTypeRange({
                            startDate: oin,
                            type: CalendarDayType.Type08, // Green
                            tooltip: "Present (Checked In)"
                        }));
                    }
                }  
            });
            
            console.log("_calculateAttendanceSummary totaWorkedHours",totaWorkedHours);
            console.log("_calculateAttendanceSummary presentDays",presentDays);
            console.log("_calculateAttendanceSummary halfDays",halfDays);

            // 2. Include TODAY as Present if currently "Checked In" (not yet saved to DB)
            var oNow = new Date();
            var sTodayKey = oNow.getFullYear() + "-" +
                String(oNow.getMonth() + 1).padStart(2, "0") + "-" +
                String(oNow.getDate()).padStart(2, "0");

                console.log("oModel.getProperty(/CurrentStatus)",oModel.getProperty("/CurrentStatus"));

            if (oModel.getProperty("/CurrentStatus") === "Checked In" && !oAttendedDatesMap[sTodayKey]) {
                presentDays++;
                oAttendedDatesMap[sTodayKey] = "Present";

                if (oCalendar) {
                    oCalendar.addSpecialDate(new DateTypeRange({
                        startDate: oNow,
                        type: CalendarDayType.Type08, // Green
                        tooltip: "Present (Checked In)"
                    }));
                }
            }

            // calculating absent days (absent days=elapsed present days - (weekend+holidays))

            var oNow = new Date();
            var iTargetYear = iYear || oNow.getFullYear();
            var iTargetMonth = iMonth || (oNow.getMonth() + 1); // 1-indexed (12 = Dec)
            var aHolidays = aDeclaredHolidays || []; // Array of "YYYY-MM-DD" strings

            var firstDay = 1;
            var monthStart = new Date(iTargetYear, iTargetMonth - 1, 1);
            var monthEnd = new Date(iTargetYear, iTargetMonth, 0);
            if(joiningDate > monthEnd){
                //employee had not joined yet,skip loop
                firstDay = 32;
            }else if(joiningDate > monthStart){
                firstDay = joiningDate.getDate();
            }
            var bIsCurrentMonth = (iTargetYear === oNow.getFullYear() && iTargetMonth === (oNow.getMonth() + 1));
            var iLastDay = bIsCurrentMonth
                ? oNow.getDate()
                : new Date(iTargetYear, iTargetMonth, 0).getDate();

                var absentDays = 0;

            if (Array.isArray(aHolidays) && oCalendar) {
                console.log("aHolidays",aHolidays);
                aHolidays.forEach(function (sHolidayStr) {
                    var oHolidayDate = new Date(sHolidayStr + "T00:00:00");
                    console.log("oHolidayDate",oHolidayDate);
                    oCalendar.addSpecialDate(new DateTypeRange({
                        startDate: oHolidayDate,
                        type: CalendarDayType.Type01, // Blue
                        tooltip: "Holiday"
                    }));
                });            
            }
            
            var oNow = new Date();
            var todayDate = oNow.toDateString();
            
            console.log("bfr for loop todayTime");
            for (var d = firstDay; d <= iLastDay; d++) {
                var toolTipValue = "Absent";
                var oCurrentDate = new Date(iTargetYear, iTargetMonth - 1, d);
                var iDayOfWeek = oCurrentDate.getDay(); // 0 = Sun, 6 = Sat

                var sDateStr = iTargetYear + "-" +
                    String(iTargetMonth).padStart(2, "0") + "-" +
                    String(d).padStart(2, "0");

                console.log("oCurrentDate",oCurrentDate,"todayDate",todayDate);
                var bIsToday = (oCurrentDate.toDateString() === todayDate);
                var bIsWeekend = (iDayOfWeek === 0 || iDayOfWeek === 6);
                var bIsHoliday = aHolidays.indexOf(sDateStr) !== -1;
                //console.log("bIsHoliday",bIsHoliday);
                console.log("oCurrentDate",oCurrentDate);
                console.log("absentTimeMap[sDateStr]",absentTimeMap[sDateStr]);
                console.log("bIsToday",bIsToday);
               if (!bIsWeekend && !bIsHoliday && !oAttendedDatesMap[sDateStr] && !bIsToday || (bIsToday && absentTimeMap[sDateStr] !== undefined)) {
                    // Missing row on a working day -> Count and highlight as Absent
                    absentDays++;

                    //checking if current date worked hours is not NAN 
                    if (typeof absentTimeMap[sDateStr] === "number" && !Number.isNaN(absentTimeMap[sDateStr])){
                        const hours = Math.floor(absentTimeMap[sDateStr]);
                        const minutes = Math.round((absentTimeMap[sDateStr] - hours) * 60);
                        console.log("hours for absent",hours,"minutes",minutes);
                        var sFormattedAbsentHours = hours + " h " + minutes + " m";
                        toolTipValue = "Absent (" + sFormattedAbsentHours + ")";
                        }

                    if (oCalendar) {
                        oCalendar.addSpecialDate(new DateTypeRange({
                            startDate: oCurrentDate,
                            type: CalendarDayType.Type03, // Red
                            tooltip: toolTipValue
                        }));
                    }
                }
            }


            console.log("totaWorkedHours",totaWorkedHours);
            const hours = Math.floor(totaWorkedHours);
            const minutes = Math.round((totaWorkedHours - hours) * 60);
            console.log("hours",hours,"minutes",minutes);
            var sFormattedHours = hours + " h " + minutes + " m";

            console.log("sFormattedHours",sFormattedHours);

           
            oModel.setProperty("/presentDays", presentDays);
            oModel.setProperty("/totalHours", sFormattedHours);
            oModel.setProperty("/absentDays", absentDays);
            oModel.setProperty("/halfDays", halfDays);
            oModel.refresh(true);


        },

        _formatToolTipTime:function(WorkedHours){
            const hours = Math.floor(WorkedHours);
            const minutes = Math.round((WorkedHours - hours) * 60);
            console.log("inside _formatToolTipTime",hours,"minutes",minutes);
            var sFormattedAbsentHours = hours + " h " + minutes + " m";

            return sFormattedAbsentHours;
        },

        _prepareStoredFaceDescriptor: async function (storedPhotoFromDB) {
     
            console.log("inside _prepareStoredFaceDescriptor");
            var oModel = this.getView().getModel("DBdataModel");
            this.setStoredEmployeePhoto(storedPhotoFromDB);
            if (!storedPhotoFromDB) {
                console.log("inside if (!storedPhotoFromDB)")
                oModel.setProperty("/statusType", "Error");
                oModel.setProperty("/statusMessage", "No stored reference photo available.");
                return;
            }

            // Compute & cache the stored photo descriptor if not already cached
            if (!this._oCachedStoredDescriptor) {
                console.log("inside if (!this._oCachedStoredDescriptor)")

                const oStoredImg = await this._base64ToImage(storedPhotoFromDB);
                const iSrcWidth = oStoredImg.naturalWidth || oStoredImg.width;
                const iSrcHeight = oStoredImg.naturalHeight || oStoredImg.height;

                if (!iSrcWidth || !iSrcHeight) {
                    throw new Error("Stored employee photo failed to load dimensions.");
                }
                // 1. Downscale to max 320px width to avoid heavy pixel processing
                const oCanvas = document.createElement("canvas");
                const fScale = Math.min(1, 320 / iSrcWidth);
                oCanvas.width = Math.round(iSrcWidth * fScale);
                oCanvas.height = Math.round(iSrcHeight * fScale);

                const oCtx = oCanvas.getContext("2d", { willReadFrequently: true });
                oCtx.drawImage(oStoredImg, 0, 0, oCanvas.width, oCanvas.height);
                console.log("TinyFaceDetector missed stored photo, falling back to SsdMobilenetv1...");

                const oStoredDetection = await window.faceapi
                    .detectSingleFace(oCanvas, new window.faceapi.SsdMobilenetv1Options({ minConfidence: 0.3 }))
                    .withFaceLandmarks()
                    .withFaceDescriptor();
                
                console.log("oStoredDetection",oStoredDetection);

                if (!oStoredDetection) {
                    throw new Error("No face detected in the stored employee photo.");
                }
                this._oCachedStoredDescriptor = oStoredDetection.descriptor;
            }
            return this._oCachedStoredDescriptor;

        },
        // on click of check in / check out button
        onTogglePress:async function(){

            BusyIndicator.show(0);
            //getting the emp stored photo from DB
            var storedPhotoFromDB = "data:image/jpeg;base64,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";
          
            await this._prepareStoredFaceDescriptor(storedPhotoFromDB);

            var oModel = this.getView().getModel("DBdataModel");
            //var sStatus = oModel.getProperty("/CurrentStatus");

            // reset selfie & button properties every time the dialog is triggered
            oModel.setProperty("/photoBase64", null);
            oModel.setProperty("/captureBtnText", "Capture Selfie");
            oModel.setProperty("/canSubmit", false);

            // opens the dialog to capture employee photo
             if (!this._pDialog) {
                this._pDialog = Fragment.load({
                    id: this.getView().getId(),
                    name: "com.sap.attmodule.empatt.fragment.AttPunchDialog",
                    controller: this
                }).then(function (oDialog) {
                    this.getView().addDependent(oDialog);
                    return oDialog;
                }.bind(this));
            }

            this._pDialog.then(function (oDialog) {
                BusyIndicator.hide();
                oDialog.open();
            });
        },
        
        // click on cancel diaog button
        onCloseDialog: function () {
            this.byId("PunchDialog").close();
        },

         // Stop camera stream when closing dialog
        onDialogBeforeClose: function () {
            var oModel = this.getView().getModel("DBdataModel");
            oModel.setProperty("/photoBase64", null);
            oModel.setProperty("/captureBtnText", "Capture Selfie");
            oModel.setProperty("/canSubmit", false);
            
            this.stopCamera();
        },

        stopCamera:function(){
            if (this._oMediaStream) {
                this._oMediaStream.getTracks().forEach(function (track) {
                    track.stop();
                });
                this._oMediaStream = null;
            }
        },

        _loadFaceApiModels: async function () {
            const oViewModel = this.getView().getModel("DBdataModel");
            const sModelPath = this.getOwnerComponent().getManifestObject().resolveUri("models"); //sap.ui.require.toUrl("com/sap/att/module/empatt/models");

            try {
               await Promise.all([
                    window.faceapi.nets.tinyFaceDetector.loadFromUri(sModelPath),
                    window.faceapi.nets.faceLandmark68TinyNet.loadFromUri(sModelPath),
                    window.faceapi.nets.ssdMobilenetv1.loadFromUri(sModelPath),
                    window.faceapi.nets.faceLandmark68Net.loadFromUri(sModelPath),
                    window.faceapi.nets.faceRecognitionNet.loadFromUri(sModelPath)
                                ]);


                oViewModel.setProperty("/modelsLoaded", true);
                oViewModel.setProperty("/statusMessage", "");
            } catch (oErr) {
                oViewModel.setProperty("/statusType", "Error");
                oViewModel.setProperty("/statusMessage", "Error loading models from webapp/models.");
            }
        },

        // converting base64 to image format
         _base64ToImage: function (sBase64) {
            return new Promise((resolve, reject) => {
                const oImg = new Image();
                oImg.onload = () => resolve(oImg);
                oImg.onerror = () => reject(new Error("Invalid stored Base64 photo format."));
                oImg.src = sBase64.startsWith("data:image")
                    ? sBase64
                    : "data:image/jpeg;base64," + sBase64;
            });
        },

        // Start Camera & Fetch GPS after Dialog opens
        onDialogAfterOpen: function () {

            var oModel = this.getView().getModel("DBdataModel");
            console.log("onDialogAfterOpen",oModel.getProperty("/modelsLoaded"));
           

            if (!oModel.getProperty("/modelsLoaded")) {
                oModel.setProperty("/statusType", "Warning");
                oModel.setProperty("/statusMessage", "Models are still loading. Please wait.");
                return;
            }


            var oVideo = document.getElementById("webcamVideo");
            var oCanvas = document.getElementById("webcamCanvas");

            oVideo.style.display = "block";
            oCanvas.style.display = "none";

            // Start Webcam
            if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
                navigator.mediaDevices.getUserMedia({ video: true })
                    .then(function (stream) {
                        this._oMediaStream = stream;
                        oVideo.srcObject = stream;
                    }.bind(this))
                    .catch(function () {
                        MessageBox.error("Camera access denied. Please allow camera permissions.");
                    });
            }

            // Get GPS Coordinates
            if (navigator.geolocation) {
                navigator.geolocation.getCurrentPosition(
                    function (pos) {
                        var fLat = pos.coords.latitude.toFixed(6);
                        var fLng = pos.coords.longitude.toFixed(6);
                        var faccuracy = pos.coords.accuracy;
                        oModel.setProperty("/Latitude", fLat);
                        oModel.setProperty("/Longitude", fLng);
                        oModel.setProperty("/LocationAccuracy", faccuracy);
                        console.log("Latitude",fLat,"Longitude",fLng);
                        oModel.setProperty("/locationText", "Lat: " + fLat + ", Lng: " + fLng);
                        this._checkReadyToSubmit();
                    }.bind(this),
                    function () {
                        oModel.setProperty("/locationText", "Unable to fetch GPS location.");
                    }
                );
            }
        },

        setStoredEmployeePhoto: function (sBase64Photo) {
            this.getView().getModel("DBdataModel").setProperty("/storedBase64", sBase64Photo);
            this._oCachedStoredDescriptor = null; // Reset cached descriptor for the new photo
        },
        // 3. Capture Photo from Video Stream
        onCapturePhoto:async function () {

            var oModel = this.getView().getModel("DBdataModel");
            var oVideo = document.getElementById("webcamVideo");
            var oCanvas = document.getElementById("webcamCanvas");
            console.log("inside onCapturePhoto",oModel.getProperty("/photoBase64"));

                
            if (!oModel.getProperty("/photoBase64")) {
                BusyIndicator.show(0);
                console.log("inside if onCapturePhoto");
                
                try {
                    oCanvas.width = 320;
                    oCanvas.height = 240;
                    var oCtx = oCanvas.getContext("2d");
                    oCtx.drawImage(oVideo, 0, 0, oCanvas.width, oCanvas.height);

                     // 2. Use TinyFaceDetectorOptions + tiny landmarks (true) for <200ms execution
                    const oOptions = new window.faceapi.TinyFaceDetectorOptions({
                        inputSize: 320,
                        scoreThreshold: 0.4
                    });
                    //Extract descriptor from the live selfie
                    const oSelfieDetection = await window.faceapi
                        .detectSingleFace(oCanvas,oOptions)
                        .withFaceLandmarks()
                        .withFaceDescriptor();

                    console.log("oSelfieDetection",oSelfieDetection);

                    if (!oSelfieDetection) {
                        throw new Error("No face detected in selfie. Face the camera clearly.");
                    }
            
                    var storedPhotoFromDB = "data:image/jpeg;base64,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";
                    const oStoredDescriptor = await this._prepareStoredFaceDescriptor(storedPhotoFromDB);

                    // Compare descriptors (< 0.50 is a reliable match)
                    const fDistance = window.faceapi.euclideanDistance(
                        oStoredDescriptor,
                        oSelfieDetection.descriptor
                    );

                    console.log("fDistance",fDistance);
                    
                    if (fDistance < 0.50) {
                        var sDataUrl = oCanvas.toDataURL("image/jpeg", 0.7);
                        oModel.setProperty("/statusType", "Success");
                        oModel.setProperty("/statusMessage", `Attendance Verified! (Score: ${fDistance.toFixed(3)})`);
                        this.stopCamera();
                    } else {
                        sap.m.MessageBox.error("Face did not match (Score: ${fDistance.toFixed(3)}). Try again.`);" );
                        oModel.setProperty("/statusType", "Warning");
                        oModel.setProperty("/statusMessage", `Face did not match (Score: ${fDistance.toFixed(3)}). Try again.`);
                   
                    }

                    oModel.setProperty("/photoBase64", sDataUrl);
                    oModel.setProperty("/captureBtnText", "Retake Selfie");
                    
                    oVideo.style.display = "none";
                    oCanvas.style.display = "block";
                     } catch (err) {
                        console.error("Face capture error:", err);
                        sap.m.MessageBox.error("Error verifying face: " + err.message);
                    } finally {
                        BusyIndicator.hide();
                    }
        
            } else {
                console.log("inside else");
                
                // Reset to retake
                oModel.setProperty("/photoBase64", null);
                oModel.setProperty("/captureBtnText", "Capture Selfie");
                oVideo.style.display = "block";
                oCanvas.style.display = "none";
            }
            this._checkReadyToSubmit();
        },

         _checkReadyToSubmit: function () {
            var oModel = this.getView().getModel("DBdataModel");
            console.log("inside _checkReadyToSubmit",oModel.getProperty("/Latitude"));
            console.log("inside _checkReadyToSubmit statusType",oModel.getProperty("/statusType"));
            var bReady = Boolean(oModel.getProperty("/statusType") === "Success" && oModel.getProperty("/Latitude"));
            console.log("bReady",bReady);
            oModel.setProperty("/canSubmit", bReady);
            oModel.setProperty("VerificationStatus", "Verified");
        },

        _getShiftId:function(){

            var that = this;
            var oModel = that.getView().getModel("DBdataModel");
            // getting shift id from shift table
            var oDbConfig = CommonFunctions.DBdetails("Shift");

             jQuery.ajax({
               
                url: oDbConfig.url,
                headers: oDbConfig.headers,
                type: "GET",
                contentType: "application/json",
                success: function (oResponse) {
                    var shiftInfo = oResponse.value || oResponse.data || (Array.isArray(oResponse) ? oResponse : []);
                    console.log("shiftInfo",shiftInfo);

                    var aFormattedShifts = shiftInfo.map(function (oShift) {
                    return {
                        ShiftID: oShift.ShiftID,
                        ShiftName: oShift.ShiftName,
                        StartTime: oShift.StartTime ? String(oShift.StartTime).slice(0, 5) : "",
                        EndTime: oShift.EndTime ? String(oShift.EndTime).slice(0, 5) : ""
                    };
                });

                console.log("aFormattedShifts",aFormattedShifts);
                oModel.setProperty("/shiftList", aFormattedShifts);

                // Pre-selecting the first shift if ShiftID is not already set
                if (aFormattedShifts.length > 0 && !oModel.getProperty("/ShiftID")) {
                    oModel.setProperty("/ShiftID", aFormattedShifts[0].ShiftID);
                }

                oModel.refresh(true);

                }.bind(this),
                error: function (oError) {
                    console.error("Failed to load shift table:", oError.responseText);
                }
            });
        },

        // Triggered when the user clicks any dynamically generated Shift RadioButton
        onSelectDynamicShift: function (oEvent) {
            if (oEvent.getParameter("selected")) {
                var oCtx = oEvent.getSource().getBindingContext("DBdataModel");
                var sSelectedShiftId = oCtx.getProperty("ShiftID");
                var oModel = this.getView().getModel("DBdataModel");
                oModel.setProperty("/ShiftID", sSelectedShiftId);
                console.log("Selected ShiftID:", sSelectedShiftId);
            }
        },

        sendDataOnComplete:function(){

            var oModel = this.getView().getModel("DBdataModel");

            var oNow = new Date(); //"2026-11-18"
            var sDate = String(oNow.getFullYear())+"-"+String(oNow.getMonth()+1).padStart(2, "0")+"-"+String(oNow.getDate()).padStart(2, "0");
            console.log("sendDataOnComplete sDate",sDate);
            //"2026-11-17 09:00:00"
            var sTime = String(oNow.getHours()).padStart(2, "0")+":"+String(oNow.getMinutes()).padStart(2, "0")+":"+String(oNow.getSeconds()).padStart(2, "0");
            console.log("sendDataOnComplete sTime",sTime);
            var dateTime = sDate +" "+ sTime
            console.log("sendDataOnComplete dateTime",dateTime);

            var finalCheckOutPayload = {
                    "DailyID": "4a4d3332-7c56-43d3-a684-3ec0b5957fde",  
                    "CustomerID": "CUS00000002", 
                    "EmployeeID": oModel.getProperty("/EmployeeID"),  
                    "Date": sDate, 
                    "ShiftID": oModel.getProperty("/ShiftID"),
                    "PunchIn": oModel.getProperty("/punchCheckIndateTime"), 
                    "PunchOut": dateTime, 
                    "TotalBreak": 30 
            }

            var oDbConfig = CommonFunctions.DBdetails("DailyAttendance");

             // Executing the POST AJAX call
            jQuery.ajax({
                url: oDbConfig.url,
                headers: oDbConfig.headers,
                type: "POST",
                contentType: "application/json",
                dataType: "json",
                                
                data: JSON.stringify({data:finalCheckOutPayload}),
                success: function (oResponse) {
                    sap.m.MessageToast.show("Saved Punch Details successfully!");
                    
                    this._loadEmpDataFromDB(oModel.getProperty("/EmployeeID"));
                    this.onCloseDialog();
                }.bind(this),
                error: function (oError) {
                    console.error("POST failed:", oError);
                    console.error("Exact Server Error:", oError.responseText);
                    sap.m.MessageBox.error("Server Error: " + oError.responseText);
                    sap.m.MessageBox.error("Failed to save data. Status: " + oError.status);
                }.bind(this)
            }); 
        },

        onSubmitPunch:function(){
            var oModel = this.getView().getModel("DBdataModel");

            var oNow = new Date(); //"2026-11-18"
            var sDate = String(oNow.getFullYear())+"-"+String(oNow.getMonth()+1).padStart(2, "0")+"-"+String(oNow.getDate()).padStart(2, "0");
            console.log("onSubmitPunch sDate",sDate);
            //"2026-11-17 09:00:00"
            var sTime = String(oNow.getHours()).padStart(2, "0")+":"+String(oNow.getMinutes()).padStart(2, "0")+":"+String(oNow.getSeconds()).padStart(2, "0");
            console.log("onSubmitPunch sTime",sTime);
            var dateTime = sDate +" "+ sTime
            console.log("onSubmitPunch dateTime",dateTime);

            var checkInPayload = {
                "AttendanceID": "ATT001", 
                "EmployeeID": oModel.getProperty("/EmployeeID"), 
                "AttendanceDate": sDate, 
                "PunchDateTime": dateTime,
                "PunchType": oModel.getProperty("/buttonText"), 
                "AttendanceMode": "Camera", 
                "Latitude": oModel.getProperty("/Latitude"),
                "Longitude": oModel.getProperty("/Longitude"),
                "LocationAccuracy": oModel.getProperty("/LocationAccuracy"),
                "DeviceID": "DEVICE-A1B2C3", 
                "VerificationStatus": "Verified", 
                "FaceVerified": oModel.setProperty("/canSubmit")
            };

            var punchType = oModel.getProperty("/buttonText")
            if( punchType == "Check In" || punchType == "Check Out"){
                var payload = checkInPayload;
                var oDbConfig = CommonFunctions.DBdetails("RawAttendance");
            }
          

            // Executing the POST AJAX call
            jQuery.ajax({
                url: oDbConfig.url,
                headers: oDbConfig.headers,
                type: "POST",
                contentType: "application/json",
                dataType: "json",
                 
               
                data: JSON.stringify({data:payload}),
                success: async function (oResponse) {
                    sap.m.MessageToast.show("Saved Punch Details successfully!");
            
                    // if PunchType == "Check Out" then send daily attendence to the DB
                    if(oModel.getProperty("/buttonText") === "Check Out"){

                        await this.sendDataOnComplete();
                    }
                    // updating the DBdataModel with the saved status
                    //this.updateUIafterPunch(sTime,);
                    this._loadEmpDataFromDB(oModel.getProperty("/EmployeeID"));
                    this.onCloseDialog();
                }.bind(this),
                error: function (oError) {
                    console.error("POST failed:", oError);
                    console.error("Exact Server Error:", oError.responseText);
                    sap.m.MessageBox.error("Server Error: " + oError.responseText);
                    sap.m.MessageBox.error("Failed to save data. Status: " + oError.status);
                }.bind(this)
            });
        },

        updateUIafterPunch:function(time){
            var oModel = this.getView().getModel("DBdataModel");
             oModel.setProperty("/CurrentStatus","Checked In");
             oModel.setProperty("/checkInTime",time);
             //oModel.setProperty("/checkOutTime","Checked In");
             oModel.setProperty("/buttonText","Check Out");
             oModel.setProperty("/badgeText","Active");
            
        },

        lockCalendarToMonth: function (iYear, iMonth) {
            const oCalendar = this.byId("attendanceCalendar");

            if (!oCalendar) {
                console.warn("Calendar control not found in EmployeeHomePage view");
                return;
            }

            // First and last day of the target month
            const oFirstDay = new Date(iYear, iMonth, 1);
            const oLastDay = new Date(iYear, iMonth + 1, 0);

            // Reset bounds before updating to avoid minDate > maxDate conflicts
            oCalendar.setMinDate(null);
            oCalendar.setMaxDate(null);

            // Restrict selectable dates to that month
            oCalendar.setMinDate(oFirstDay);
            oCalendar.setMaxDate(oLastDay);

            // Force the calendar view to display that month
            oCalendar.displayDate(oFirstDay);
        }



     });
});