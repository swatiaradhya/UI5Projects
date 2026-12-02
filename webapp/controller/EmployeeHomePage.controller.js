sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "com/sap/attmodule/empatt/controller/CommonFunctions.controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/Fragment",
    "sap/ui/core/format/DateFormat",
    "sap/m/MessageBox"
], (Controller,CommonFunctions,JSONModel,Fragment,DateFormat,MessageBox) => {
    "use strict";

    return Controller.extend("com.sap.attmodule.empatt.controller.EmployeeHomePage", {
        onInit() {
    
            var oDBdata = {
                "AttendanceID": "4a4d3332-7c56-43d3-a684-3ec0b5957fde", 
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
                halfDays:0
            };

            this.getView().setModel( new JSONModel(oDBdata),"DBdataModel");
            this._oMediaStream = null;
            this._loadEmpDataFromDB();

            var oToday = new Date();
            this.loadMonthAttendance(oToday.getFullYear(), oToday.getMonth() + 1);

            
        },

        // calculating attendance summary for onemonth
        loadMonthAttendance: function (iYear, iMonth) {
            var oModel = this.getView().getModel("DBdataModel");
            //var sEmployeeId = oModel.getProperty("/employeeId");

            // 1. Calculate first day (00:00:00) and last day (23:59:59) of the month
            // Note: JavaScript Date months are 0-indexed (0 = Jan, 10 = Nov)
            var oStartDate = new Date(iYear, iMonth - 1, 1, 0, 0, 0);
            var oEndDate = new Date(iYear, iMonth, 0, 23, 59, 59, 999);
            console.log("oStartDate",oStartDate);
            console.log("oEndDate",oEndDate);

           // var sStartIso = oStartDate.toISOString();
           // var sEndIso = oEndDate.toISOString();
            var sFilter = "PunchDateTime ge " + oStartDate + " " +
                        "and PunchDateTime le " + oEndDate;
            console.log("sFilter",sFilter);

            var oDbConfig = CommonFunctions.DBdetails("DailyAttendance?$sFilter="+encodeURIComponent(sFilter))

            jQuery.ajax({
               
                url: oDbConfig.url,
                headers: oDbConfig.headers,
                type: "GET",
                contentType: "application/json",
                success: function (oResponse) {
                    var aMonthlyPunches = oResponse.value || oResponse.data || (Array.isArray(oResponse) ? oResponse : []);
                    console.log("Monthly Attendance Records:", aMonthlyPunches);
                   
                          
                    this._calculateAttendanceSummary(aMonthlyPunches);

                }.bind(this),
                error: function (oError) {
                    console.error("Failed to load monthly attendance:", oError.responseText);
                }
            });
        },

        // getting DB values using GET AJAX call
        _loadEmpDataFromDB:function(){
        
            var oModel = this.getView().getModel("DBdataModel");
            var oDbConfig = CommonFunctions.DBdetails("RawAttendance");
            // 2. Executing the GET AJAX call
            jQuery.ajax({

                url: oDbConfig.url,
                headers: oDbConfig.headers,
                type: "GET",
                contentType: "application/json",
                dataType: "json",
                 
                success: function (oResponse) {
                    
                    var aAllPunches = oResponse.value || oResponse.data || (Array.isArray(oResponse) ? oResponse : []);
                    console.log("aAllPunches",aAllPunches);

                    var oNow = new Date(); //"2026-11-18"
                    var todayDate = String(oNow.getFullYear())+"-"+String(oNow.getMonth()+1).padStart(2, "0")+"-"+String(oNow.getDate()).padStart(2, "0");
                    console.log("todayDate",todayDate);
                    //"2026-11-17 09:00:00"
                    //var sTime = String(oNow.getHours())+":"+String(oNow.getMinutes())+":"+String(oNow.getSeconds());
                    //console.log("sTime",sTime);
                    //var dateTime = sDate +" "+ sTime

                    // Filter only todays punches
                    var aTodayPunches = aAllPunches.filter(function (oItem) {
                        
                        console.log("oItem",oItem.AttendanceDate);
                        if (!oItem.AttendanceDate) {
                            return false;
                        }

                        var dateFromDB = oItem.AttendanceDate.split("T")[0];
                        console.log("dateFromDB",dateFromDB);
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
                    }) || aTodayPunches[aTodayPunches.length - 1];
                    var oOutPunch = aTodayPunches.find(function (p) {
                        console.log("oOutPunch p.PunchType",p.PunchType);
                        return p.PunchType === "Check Out"; 
                    });
                    console.log("oInPunch",oInPunch);
                    console.log("oOutPunch",oOutPunch);

                    //var timeFromDB = oInPunch.PunchDateTime.split("T")[1].split(".")[0]; 
                    var oDate = new Date(oInPunch.PunchDateTime);
                    console.log("oDate",oDate);
                    var dFormat = DateFormat.getTimeInstance({ pattern: "hh:mm a" });
                    //console.log("dFormat",dFormat);
                    var sLocalTime12 = dFormat.format(oDate,true);
                    console.log("sLocalTime12",sLocalTime12);

                    //converting dateTime into DB accepting values
                    console.log("oInPunch.PunchDateTime",oInPunch.PunchDateTime);
                    var timeFromDB = oInPunch.PunchDateTime.slice(0, 19).replace("T", " ");
                    console.log("timeFromDB",timeFromDB);
                    
                    if (oInPunch) {
                        console.log("inside oInPunch timeFromDB",oDate);
                        oModel.setProperty("/CurrentStatus", "Checked In");
                        oModel.setProperty("/punchCheckIndateTime",timeFromDB);
                        oModel.setProperty("/checkInTime",sLocalTime12);
                        oModel.setProperty("/buttonText", "Check Out");
                        oModel.setProperty("/badgeText", "Active");
                    }

                    if (oOutPunch) {
                        console.log("inside oOutPunch timeFromDB",sLocalTime12);
                        oModel.setProperty("/CurrentStatus", "Checked Out");
                        oModel.setProperty("/checkOutTime", sLocalTime12);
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
        _calculateAttendanceSummary:function(monthlyRows){
            var presentDays = 0;
            var halfDays = 0;
            var totaWorkedHours = 0;

            monthlyRows.forEach(function (oRows){
                if((oRows.PunchIn) && (oRows.PunchOut)){
                    var oin = new Date(oRows.PunchIn);
                    var oOut = new Date(oRows.PunchOut);
                    console.log("_calculateAttendanceSummary oin",oin);
                    console.log("_calculateAttendanceSummary oOut",oOut);

                    var workedHours = (oOut-oin) / (1000*60*60);
                    console.log("_calculateAttendanceSummary workedHours",workedHours);


                    if (workedHours >= 8){
                        presentDays++;
                    }else if (workedHours >= 4 && workedHours < 8){
                        halfDays++;
                    }

                    if (workedHours > 0){
                        totaWorkedHours = totaWorkedHours + workedHours;
                    }
                }
                else if(oRows.PunchIn && !oRows.PunchOut){ //means emp logged in and still working
                    presentDays++;
                }  
            });

            console.log("_calculateAttendanceSummary totaWorkedHours",totaWorkedHours);
            console.log("_calculateAttendanceSummary presentDays",presentDays);
            console.log("_calculateAttendanceSummary totaWorkedHours",halfDays,sFormattedHours);

            var sFormattedHours = Math.round(totaWorkedHours) + " h";

            var oModel = this.getView().getModel("DBdataModel");
            oModel.setProperty("/presentDays", presentDays);
            oModel.setProperty("/totalHours", sFormattedHours);
            oModel.setProperty("/halfDays", halfDays);
            oModel.refresh(true);


        },
        // on click of check in / check out button
        onTogglePress:function(){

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
                oDialog.open();
            });
        },
        
        // click on cancel diaog button
        onCloseDialog: function () {
            this.byId("PunchDialog").close();
        },

         // Stop camera stream when closing dialog
        onDialogBeforeClose: function () {
            if (this._oMediaStream) {
                this._oMediaStream.getTracks().forEach(function (track) {
                    track.stop();
                });
                this._oMediaStream = null;
            }
        },


        // Start Camera & Fetch GPS after Dialog opens
        onDialogAfterOpen: function () {
            var oModel = this.getView().getModel("DBdataModel");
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

        // 3. Capture Photo from Video Stream
        onCapturePhoto: function () {
            var oModel = this.getView().getModel("DBdataModel");
            var oVideo = document.getElementById("webcamVideo");
            var oCanvas = document.getElementById("webcamCanvas");
           // console.log("inside onCapturePhoto",oModel.getProperty("/photoBase64"));
                
            if (!oModel.getProperty("/photoBase64")) {
                console.log("inside if onCapturePhoto");
                
                var oCtx = oCanvas.getContext("2d");
                oCtx.drawImage(oVideo, 0, 0, oCanvas.width, oCanvas.height);
                var sDataUrl = oCanvas.toDataURL("image/jpeg", 0.7);

                oModel.setProperty("/photoBase64", sDataUrl);
                oModel.setProperty("/captureBtnText", "Retake Selfie");
                oVideo.style.display = "none";
                oCanvas.style.display = "block";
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
            var bReady = Boolean(oModel.getProperty("/photoBase64") && oModel.getProperty("/Latitude"));
            console.log("bReady",bReady);
            oModel.setProperty("/canSubmit", bReady);
            oModel.setProperty("VerificationStatus", "Verified");
        },

        onSubmitPunch:function(){
            var oModel = this.getView().getModel("DBdataModel");

            var oNow = new Date(); //"2026-11-18"
            var sDate = String(oNow.getFullYear())+"-"+String(oNow.getMonth()+1).padStart(2, "0")+"-"+String(oNow.getDate()).padStart(2, "0");
            console.log("onSubmitPunch sDate",sDate);
            //"2026-11-17 09:00:00"
            var sTime = String(oNow.getHours())+":"+String(oNow.getMinutes())+":"+String(oNow.getSeconds());
            console.log("onSubmitPunch sTime",sTime);
            var dateTime = sDate +" "+ sTime
            console.log("onSubmitPunch dateTime",dateTime);

            var checkInPayload = {
                "AttendanceID": "ATT001", 
                "EmployeeID": "EMP001", 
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

            var checkOutPayload = {
                    "DailyID": "", 
                    "CustomerID": "CUS00000001", 
                    "EmployeeID": "EMP0002", 
                    "Date": sDate, 
                    "ShiftID": "SHIFT002",
                    "PunchIn": oModel.getProperty("/punchCheckIndateTime"), 
                    "PunchOut": dateTime, 
                    "TotalBreak": 30 
            }
           
            var punchType = oModel.getProperty("/buttonText")
            if( punchType == "Check In"){
                var payload = checkInPayload;
                var oDbConfig = CommonFunctions.DBdetails("RawAttendance");
            }
            if(punchType == "Check Out"){
                var payload = checkOutPayload;
                var oDbConfig = CommonFunctions.DBdetails("DailyAttendance");
            }
            console.log("punchType",punchType);
           

            // 2. Executing the POST AJAX call
            jQuery.ajax({
                url: oDbConfig.url,
                headers: oDbConfig.headers,
                type: "POST",
                contentType: "application/json",
                dataType: "json",
                 
               
                data: JSON.stringify({data:payload}),
                success: function (oResponse) {
                    sap.m.MessageToast.show("Saved Punch Details successfully!");

                    // if PunchType == "Check Out" then send daily attendence to the DB
                   // if(PunchType == "Check Out"){
                        //this.sendDailyAtt();
                    //}
                    // updating the DBdataModel with the saved status
                    //this.updateUIafterPunch(sTime,);
                    this._loadEmpDataFromDB();
                    this.onCloseDialog();
                }.bind(this),
                error: function (oError) {
                    console.error("POST failed:", oError);
                    sap.m.MessageBox.error("Failed to save data. Status: " + oError.status);
                }.bind(this)
            });
        },

        // sending daily attendence to the DB
        //sendDailyAtt:function(){

        //},

        updateUIafterPunch:function(time){
            var oModel = this.getView().getModel("DBdataModel");
            
            //     "CurrentStatus" : "Not Checked In",
            //     checkInTime: "--:--",
            //     checkOutTime: "--:--",
            //     buttonText: "Check In",
            //     badgeText: "Pending",
             oModel.setProperty("/CurrentStatus","Checked In");
             oModel.setProperty("/checkInTime",time);
             //oModel.setProperty("/checkOutTime","Checked In");
             oModel.setProperty("/buttonText","Check Out");
             oModel.setProperty("/badgeText","Active");
            
        },


     });
});