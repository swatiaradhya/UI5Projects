sap.ui.define([
    "sap/ui/core/mvc/Controller"
], (Controller) => {
    "use strict";

    return Controller.extend("com.sap.attmodule.empatt.controller.Employee", {
        onInit() {
            console.log("inside");
            var oRouter = this.getOwnerComponent().getRouter();
            oRouter.attachRouteMatched(this._onRouteMatched, this);
        },

        //Navigating using router when a split container sidebar is clicked
        onListItemPress: function (oEvent) {
            const oItem = oEvent.getParameter("listItem");
            const routeName = oItem.data("route");
            console.log("Clicked item:", oItem.getTitle(), "| routeName:", routeName);
            if(routeName){
                this.getOwnerComponent().getRouter().navTo(routeName);
            }         
        },

        //opens the matching sidebar item whenever the URL route changes
        _onRouteMatched: function (oEvent) {
            var sRouteName = oEvent.getParameter("name");
            var oList = this.byId("sidebarList");

            if (oList) {
                oList.getItems().forEach(function (oItem) {
                    if (oItem.data("route") === sRouteName) {
                        oList.setSelectedItem(oItem, true);
                    }
                });
            }

        },

        _getEmpDetailsFromDB:function(){

            // GET AJAX call to employee deatils table
            jQuery.ajax({
                url: oDbConfig.url,
                headers: oDbConfig.headers,
                type: "GET",
                contentType: "application/json",
                dataType: "json",
                 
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
                            pendingCount = 1;
                            console.log("inside pendingCount",pendingCount)
                        }
                         else if(item.Status === "Approved"){
                            approvedCount = 1;
                        }
                         else if(item.Status === "Rejected"){
                            rejectCount = 1;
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
            
        }

       


    });
});