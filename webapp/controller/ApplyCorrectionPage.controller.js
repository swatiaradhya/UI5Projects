sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "com/sap/attmodule/empatt/controller/CommonFunctions.controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/format/DateFormat",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], (Controller,CommonFunctions,JSONModel,DateFormat,MessageToast,MessageBox) => {
    "use strict";

    return Controller.extend("com.sap.attmodule.empatt.controller.ApplyCorrectionPage", {
        onInit() {

            this.employeeID = null;
             // calling this page router
            var oRouter = this.getOwnerComponent().getRouter();
            oRouter.getRoute("RouteApplyCorrection").attachPatternMatched(this._onRouteMatched, this);

            var correctionData = new JSONModel(this._getInitialCorrectionData());
            this.getView().setModel(correctionData,"correctionFormModel");
        
        },

        _onRouteMatched: function (oEvent) {
            // extractiong empId from the URL route parameter
            var encodedData = oEvent.getParameter("arguments").empId;

            var empId = encodedData;

            if (encodedData) {
                
                var decoded = decodeURIComponent(encodedData);
                console.log("ApplyCorrectionPage:Complete Employee Row:decoded");
                if(decoded.startsWith("{")){
                    var empData = JSON.parse(decoded);
                    empId = empData.EmployeeID;

                }
            }
            this.employeeID = empId;
            console.log("ApplyCorrectionPage empId",empId);

            this.onResetPress();
        },


        _getInitialCorrectionData:function(){
            return{
                attendanceDate:"",
                correctedInTime:"",
                correctedOutTime:"",
                correctionType:"MISSED_IN",
                reason:"",
                states:{
                    attendanceDate: "None",
                    checkInTime: "None",
                    checkOutTime: "None",
                    reason: "None"
                }

            };
            
        },

        _validateCorrectionData:function(){
            var oModel = this.getView().getModel("correctionFormModel");
            var oData = oModel.getData();
            var valid = true;

            console.log("inside _validateCorrectionData",oData);
            if(oData.attendanceDate){
                console.log("inside _validateCorrectionData oData.attendanceDate",oData.attendanceDate);
                oModel.setProperty("/states/attendanceDate", "None");
                
            }else {
                oModel.setProperty("/states/attendanceDate", "Error");
                valid = false;
            }

           // oData.states.checkInTime = oData.correctedInTime ? "None" : "Error";
            if (oData.correctedInTime) {
                oModel.setProperty("/states/checkInTime", "None");
            } else {
                oModel.setProperty("/states/checkInTime", "Error");
                valid = false;
            }

           // oData.states.checkOutTime = oData.correctedOutTime ? "None" : "Error";
            if (oData.correctedOutTime) {
                oModel.setProperty("/states/checkOutTime", "None");
            } else {
                oModel.setProperty("/states/checkOutTime", "Error");
                valid = false;
            }

            //oData.states.reason = oData.reason && oData.reason.trim() ? "None" : "Error";
            if (oData.reason && oData.reason.trim()) {
                oModel.setProperty("/states/reason", "None");
            } else {
                oModel.setProperty("/states/reason", "Error");
                valid = false;
            }

            oModel.refresh(true);
            return valid;

        },
       
        //Clears the red Error border as soon as the user enters 
        
        onInputChange: function (oEvent) {
            var oControl = oEvent.getSource();
            var sNewValue = oEvent.getParameter("value") || oControl.getValue();

            if (sNewValue && sNewValue.trim()) {
                oControl.setValueState("None");
            }
        },

        onResetPress:function(){
            console.log("inside onResetPress");
            var oModel = this.getView().getModel("correctionFormModel");
            oModel.setData(this._getInitialCorrectionData());
            //MessageToast.show("Form has been reset.");
        },

        onSubmitPress:function(){
            console.log("inside onSubmitPress",this._validateCorrectionData);
            if(!this._validateCorrectionData()){
                MessageToast.show("Please fillall the required fields")
                return;
            }

            // send payload to DB
            var fieldData = this.getView().getModel("correctionFormModel").getData();
            console.log("fieldData",fieldData);

            //get current date&time
            const datetime = new Date();
            const oDateTimeFormat = DateFormat.getDateTimeInstance({
                pattern: "yyyy-MM-dd HH:mm:ss"
            });
            const formattedTime = oDateTimeFormat.format(datetime);
            //const oNow = UI5Date.getInstance();
            console.log("inside applyCorrectionView formattedTime",formattedTime);
    
            var payload = {
                "CustomerID":"CUS00000001",
                "EmployeeID": this.employeeID, 
                "RequestType": "Attendance Correction", 
                "PurposeIn": "Client Meeting", 
                "PurposeOut": "Office Work", 
                "Reason": fieldData.reason, //"Forgot to punch attendance while entering the office.", 
                "Status": "Pending", 
                "RegulationID": "a4d8c7e2-91b3-4f65-8a12-6c9d2e5f7b30", 
                "AttendanceDate": fieldData.attendanceDate, 
                "CreatedAt": formattedTime 
            };

             var oDbConfig = CommonFunctions.DBdetails("AttendanceRegulation");

             // Executing the POST AJAX call
            jQuery.ajax({
                url: oDbConfig.url,
                headers: oDbConfig.headers,
                type: "POST",
                contentType: "application/json",
                dataType: "json",
                                
                data: JSON.stringify({data:payload}),
                success: function (oData, sStatus, oJqXHR) {
                    console.log("inside Correction success",oData,sStatus);
                    MessageToast.show("Saved Correction Details successfully!");
                    this.onResetPress();
                }.bind(this),
                error: function (oError) {
                    console.error("POST failed:", oError);
                    console.error("Exact Server Error:", oError.responseText);
                    sap.m.MessageBox.error("Server Error: " + oError.responseText);
                    sap.m.MessageBox.error("Failed to save data. Status: " + oError.status);
                }.bind(this)
            }); 
            
        }


    });
});
    