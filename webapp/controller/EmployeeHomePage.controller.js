sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/Fragment",
], (Controller,JSONModel,Fragment) => {
    "use strict";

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

                "CurrentStatus" : "Not Checked In",
                checkInTime: "--:--",
                checkOutTime: "--:--",
                buttonText: "Check In",
                badgeText: "Pending",
                captureBtnText: "Capture Selfie",
                locationText: "Fetching GPS coordinates...",
                photoBase64: null,
                canSubmit:false
            };

            this.getView().setModel( new JSONModel(oDBdata),"DBdataModel");
            this._oMediaStream = null;
            this._loadEmpDataFromDB();
            
        },

        // getting DB values using GET AJAX call
        _loadEmpDataFromDB:function(){
        
            // 2. Executing the GET AJAX call
            jQuery.ajax({
                url: "  https://rest.kalpavrikshatechnologies.com/RawAttendance ",
                headers:{
                    name:"$2a$12$LC.eHGIEwcbEWhpi9gEA.umh8Psgnlva2aGfFlZLuMtPFjrMDwSui",
                    password:"$2a$12$By8zKifvRcfxTbabZJ5ssOsheOLdAxA2p6/pdaNvv1xy1aHucPm0u"
                    },
                type: "GET",
                contentType: "application/json",
                dataType: "json",
                 
                success: function (oResponse) {
                    
                    var aAllPunches = oResponse.value || oResponse.data || (Array.isArray(oResponse) ? oResponse : []);
                    console.log("aAllPunches",aAllPunches);

                    var oNow = new Date(); //"2026-11-18"
                    var todayDate = String(oNow.getFullYear())+"-"+String(oNow.getMonth()+1)+"-"+String(oNow.getDate());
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

                }.bind(this),
                error: function (oError) {
                    console.error("GET failed:", oError);
                    sap.m.MessageBox.error("Failed to get the data. Status: " + oError.status);
                }.bind(this)
            });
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


        // 2. Start Camera & Fetch GPS after Dialog opens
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
            console.log("inside onCapturePhoto",oModel.getProperty("/photoBase64"));
                
            if (!oModel.getProperty("/photoBase64")) {
                console.log("inside if onCapturePhoto",oModel.getProperty("/photoBase64"));
                
                var oCtx = oCanvas.getContext("2d");
                oCtx.drawImage(oVideo, 0, 0, oCanvas.width, oCanvas.height);
                var sDataUrl = oCanvas.toDataURL("image/jpeg", 0.7);

                oModel.setProperty("/photoBase64", sDataUrl);
                oModel.setProperty("/captureBtnText", "Retake Selfie");
                oVideo.style.display = "none";
                oCanvas.style.display = "block";
            } else {
                console.log("inside else",oModel.getProperty("/photoBase64"));
                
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
            console.log("inside _checkReadyToSubmit",oModel.getProperty("/photoBase64"),oModel.getProperty("/Latitude"));
            var bReady = Boolean(oModel.getProperty("/photoBase64") && oModel.getProperty("/Latitude"));
            console.log("bReady",bReady);
            oModel.setProperty("/canSubmit", bReady);
            oModel.setProperty("VerificationStatus", "Verified");
        },

        onSubmitPunch:function(){
            var oModel = this.getView().getModel("DBdataModel");

            var oNow = new Date(); //"2026-11-18"
            var sDate = String(oNow.getFullYear())+"-"+String(oNow.getMonth()+1)+"-"+String(oNow.getDate());
            console.log("sDate",sDate);
            //"2026-11-17 09:00:00"
            var sTime = String(oNow.getHours())+":"+String(oNow.getMinutes())+":"+String(oNow.getSeconds());
            console.log("sTime",sTime);
            var dateTime = sDate +" "+ sTime

            var payload = {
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
            console.log("payload",payload);

            // 2. Executing the POST AJAX call
            jQuery.ajax({
                url: "  https://rest.kalpavrikshatechnologies.com/RawAttendance ",
                headers:{
                    name:"$2a$12$LC.eHGIEwcbEWhpi9gEA.umh8Psgnlva2aGfFlZLuMtPFjrMDwSui",
                    password:"$2a$12$By8zKifvRcfxTbabZJ5ssOsheOLdAxA2p6/pdaNvv1xy1aHucPm0u"
                    },
                type: "POST",
                contentType: "application/json",
                dataType: "json",
                 
                data: JSON.stringify({data:payload}),
                success: function (oResponse) {
                    sap.m.MessageToast.show("Saved Punch Details successfully!");
                    // updating the DBdataModel with the saved status
                    this.updateUIafterPunch(sTime,);
                    this.onCloseDialog();
                }.bind(this),
                error: function (oError) {
                    console.error("POST failed:", oError);
                    sap.m.MessageBox.error("Failed to save data. Status: " + oError.status);
                }.bind(this)
            });
        },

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