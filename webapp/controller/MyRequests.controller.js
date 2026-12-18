sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "com/sap/attmodule/empatt/controller/CommonFunctions.controller",
    "com/sap/attmodule/empatt/model/formatter",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/BusyIndicator",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/core/format/DateFormat"
    
], (Controller,CommonFunctions,formatter,JSONModel,BusyIndicator,Filter,FilterOperator,DateFormat) => {
    "use strict";

    return Controller.extend("com.sap.attmodule.empatt.controller.MyRequests", {
        formatter: formatter,
        
        onInit() {

            var requestModel = new JSONModel({
                employeeID:"",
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

            var oModel = this.getView().getModel("RequestsModel");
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
             oModel.setProperty("/employeeID",empId);

             this.onClearDateRange();

            // fetch database function
            if (empId) {
                this._getEmpRequests(empId);
            }
        },

        onDateFilterChange:function(oEvent){

            var oModel = this.getView().getModel("RequestsModel");
            const oDate = oEvent.getSource();
            const startDate = oDate.getDateValue();
            const endDate = oDate.getSecondDateValue();
            console.log("inside onDateFilterChange:startDate",startDate,"endDate",endDate);

            if (startDate && endDate){
                const dateFormat = DateFormat.getDateInstance({ pattern: "yyyy-MM-dd"});
                const sStart = dateFormat.format(startDate);
                const sEnd = dateFormat.format(endDate);
                this._getEmpRequests(oModel.getProperty("/employeeID"),sStart,sEnd);
            }else{
                 // Reload unfiltered data when cleared
                this._getEmpRequests(oModel.getProperty("/employeeID"));
            }
        },

        onClearDateRange: function () {
            var dateRangeID = this.byId("dateRangeFilter");
            dateRangeID.setDateValue(null);
            dateRangeID.setSecondDateValue(null);
            dateRangeID.setValue(""); // Ensures the displayed text box is completely cleared

            // Reload or reset your table data here
            var oModel=this.getView().getModel("RequestsModel");
            this._getEmpRequests(oModel.getProperty("/employeeID"));
           
        },

        _getEmpRequests:function(empId,startDate,endDate){

            console.log("inside _getEmpRequests",startDate,endDate,empId);
            var oModel = this.getView().getModel("RequestsModel");

            var oDbConfig = CommonFunctions.DBdetails("AttendanceRegulation");
            BusyIndicator.show(0);

            //add query if date range is selected
            // if(startDate && endDate){
            //     //add query to url here
            // }
           
            // 2. Executing the GET AJAX call
            jQuery.ajax({

                url: oDbConfig.url,
                headers: oDbConfig.headers,
                type: "GET",
                contentType: "application/json",
                dataType: "json",
                data: {
                    
                        EmployeeID: empId,
                        StartDate: startDate,
                        EndDate: endDate
                },
                 
                success: function (oResponse) {
                    BusyIndicator.hide();
                    var allRequestsData = oResponse.value || oResponse.data || (Array.isArray(oResponse) ? oResponse : []);
                    console.log("allRequestsData",allRequestsData);

                    var pendingCount=0;
                    var approvedCount=0;
                    var rejectCount=0;

                    allRequestsData.forEach(function(item){
                        console.log("item.Status",item.Status);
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
                        totalRequest:totalRequests,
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