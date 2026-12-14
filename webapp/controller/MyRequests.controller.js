sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "com/sap/attmodule/empatt/controller/CommonFunctions.controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/BusyIndicator",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    
], (Controller,CommonFunctions,JSONModel,BusyIndicator,Filter,FilterOperator) => {
    "use strict";

    return Controller.extend("com.sap.attmodule.empatt.controller.MyRequests", {
        onInit() {

            var requestModel = new JSONModel({
                requestedDataList:[],
                requestStatus:{
                    pending:0,
                    approved:0,
                    rejected:0,
                    totalRequest:0
                }
            });
            this.getView().setModel(requestModel,"RequestsModel");

            // calling this page router
            var oRouter = this.getOwnerComponent().getRouter();
            console.log("inside RouteMyRequests");
            oRouter.getRoute("RouteMyRequests").attachPatternMatched(this._onRouteMatched, this);

            
        },

        _onRouteMatched: function (oEvent) {
            // extractiong empId from the URL route parameter
            var encodedData = oEvent.getParameter("arguments").empId;

            var empId = encodedData;

            if (encodedData) {
                
                var decoded = decodeURIComponent(encodedData);
                console.log("MyRequests:Complete Employee Row:decoded");
                if(decoded.startsWith("{")){
                    var empData = JSON.parse(decoded);
                    empId = empData.EmployeeID;

                }
            }

             console.log("MyRequests: empId",empId);
            // fetch database function
            if (empId) {
                this._getEmpRequests(empId);
            }
        },

        _getEmpRequests:function(empId){
            var oModel = this.getView().getModel("RequestsModel");

            var oDbConfig = CommonFunctions.DBdetails("AttendanceRegulation");
            BusyIndicator.show(0);
           
            // 2. Executing the GET AJAX call
            jQuery.ajax({

                url: oDbConfig.url,
                headers: oDbConfig.headers,
                type: "GET",
                contentType: "application/json",
                dataType: "json",
                data: {
                    
                        EmployeeID: empId
                    
                },
                 
                success: function (oResponse) {
                    BusyIndicator.hide();
                    var allRawRequests = oResponse.value || oResponse.data || (Array.isArray(oResponse) ? oResponse : []);
                    console.log("allRawRequests",allRawRequests);

                     // Filter strictly for the logged-in employee
                    var allRequestsData = allRawRequests.filter(function(oItem){
                        var sRecordEmpId = oItem.EmployeeID;
                        return String(sRecordEmpId).trim() === String(empId).trim();
                    })
                    console.log("inside _getEmpRequests Filtered allRequestsData:", allRequestsData);

                    var pendingCount=0;
                    var approvedCount=0;
                    var rejectCount=0;

                    allRequestsData.forEach(function(item){

                        if(item.Status === "Pending"){
                            pendingCount = pendingCount+1;
                            console.log("inside pendingCount",pendingCount)
                        }
                         else if(item.Status === "Approved"){
                            approvedCount = approvedCount+1;
                        }
                         else if(item.Status === "Rejected"){
                            rejectCount = rejectCount+1;
                        }
                    });
                        
                    var totalRequests = allRequestsData.length;
                    console.log("pendingCount",pendingCount,approvedCount,rejectCount);
                    console.log("totalRequests",totalRequests);

                    //update model
                    oModel.setProperty("/requestedDataList",allRequestsData)
                    oModel.setProperty("/requestStatus",{
                        total:totalRequests,
                        pending:pendingCount,
                        approved:approvedCount,
                        rejected:rejectCount
                    });
                


                }.bind(this),
                error: function (oError) {
                    console.error("GET failed:", oError);
                    BusyIndicator.hide();
                    sap.m.MessageBox.error("Failed to get the data. Status: " + oError.status);
                }.bind(this)
            });
        },

         onFilterStatus: function (oEvent) {
            // Get selected key ("ALL", "Pending", "Approved", or "Rejected")
            var sSelectedKey = oEvent.getParameter("item").getKey();
            var oTable = this.byId("idRequestsTable");
            var oBinding = oTable.getBinding("items");

            var aFilters = [];
            if (sSelectedKey !== "ALL") {
                aFilters.push(new Filter("Status", FilterOperator.EQ, sSelectedKey));
            }

            // Apply filter (passing empty array clears previous filters)
            oBinding.filter(aFilters);
        },
        });
});