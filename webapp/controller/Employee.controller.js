sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "com/sap/attmodule/empatt/controller/CommonFunctions.controller",
    "sap/m/MessageBox",
    "sap/ui/core/BusyIndicator"

], (Controller,CommonFunctions,MessageBox,BusyIndicator) => {
    "use strict";

    return Controller.extend("com.sap.attmodule.empatt.controller.Employee", {
        onInit() {
            console.log("inside");

            this._employeeID = null; //storing id into controller instance

            var oRouter = this.getOwnerComponent().getRouter();
            oRouter.attachRouteMatched(this._onRouteMatched, this);

            

            this._getEmpDetailsFromDB();
        },

        //Navigating using router when a split container sidebar is clicked
        onListItemPress: function (oEvent) {
            const oItem = oEvent.getParameter("listItem");
            const routeName = oItem.data("route");
            //var oSplitCont = this.byId("SplitCont");

            console.log("Clicked item:", oItem.getTitle(), "| routeName:", routeName);
            if(routeName && this._employeeID){
                this.getOwnerComponent().getRouter().navTo(routeName, {empId:this._employeeID});
            }         

            // // 2. Auto-hide the sidebar drawer on tablet/phone after selecting a menu item
            // if (!sap.ui.Device.system.desktop) {
            //     oSplitCont.hideMaster();
            // }
        },

        //opens the matching sidebar item whenever the URL route changes
        _onRouteMatched: function (oEvent) {
            var sRouteName = oEvent.getParameter("name");
            var oArgs = oEvent.getParameter("arguments") || {};
            console.log(" Employee page:sRouteName",sRouteName);

            if(oArgs.empId){
                this._employeeID = oArgs.empId;
            }

            var oList = this.byId("sidebarList");

            if (oList) {
                oList.getItems().forEach(function (oItem) {
                    console.log(" Employee page:oItem.data(route)",oItem.data("route"));
                    if (oItem.data("route") === sRouteName) {
                        oList.setSelectedItem(oItem, true);
                    }
                });
            }

        },

        onToggleSidebar: function () {
            var oSplitCont = this.byId("SplitCont");
            if (sap.ui.Device.system.phone) {
                // On phones, SplitContainer switches between master and detail pages
                if (oSplitCont.getCurrentMasterPage() === oSplitCont.getCurrentPage()) {
                    oSplitCont.backDetail();
                } else {
                    oSplitCont.toMaster(this.createId("empMaster"));
                }
            } else {
                // On tablets in ShowHideMode, show/hide the master drawer
                if (oSplitCont.isMasterShown()) {
                    oSplitCont.hideMaster();
                } else {
                    oSplitCont.showMaster();
                }
            }
        },

        _getEmpDetailsFromDB:async function(){

            var oDbConfig = CommonFunctions.DBdetails("EmployeeDetails");
            try {
                BusyIndicator.show(0);
            // GET AJAX call to employee deatils table
            var oResponse = await jQuery.ajax({
                url: oDbConfig.url,
                headers: oDbConfig.headers,
                type: "GET",
                contentType: "application/json",
                dataType: "json",
            });         
                    var allEmpData = oResponse.value || oResponse.data || (Array.isArray(oResponse) ? oResponse : []);
                    console.log("_getEmpDetailsFromDB allEmpData",allEmpData);

                    // getting the first item from list array
                    if(allEmpData.length > 0){
                        var firstData = allEmpData[0]
                    
                    //this._employeeID = firstData;
                    //console.log("this._employeeID",this._employeeID);
                    console.log("inside _getEmpDetailsFromDB success firstData:", firstData);

                    // Serialize and encode the complete first row object for URL safety
                    this._employeeID = encodeURIComponent(JSON.stringify(firstData));
                     // Automatically open EmployeeHomePage once empId is received
                    var oRouter = this.getOwnerComponent().getRouter();
                    if (this._employeeID && !oRouter.getHashChanger().getHash()) {
                        oRouter.navTo("RouteEmployeeHome", {
                            empId: this._employeeID
                        }, true);
                    }
                }else{
                    sap.m.MessageBox.error("EmployeeDetails table is empty");
                }
                }catch(oError)
                 {
                    console.error("GET failed:", oError);
                    sap.m.MessageBox.error("Failed to get the data. Status: " + oError.status);
                }finally{
                    BusyIndicator.hide();
                }
            
        }

       


    });
});