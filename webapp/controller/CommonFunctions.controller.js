sap.ui.define([], () => {
    "use strict";


    return {
        // function for CRUD operations
        DBdetails:function(sTableName){
            
            return{
                employeeId : "EMP001" ,
                url: "https://rest.kalpavrikshatechnologies.com/" + sTableName ,
                headers:{
                    name:"$2a$12$LC.eHGIEwcbEWhpi9gEA.umh8Psgnlva2aGfFlZLuMtPFjrMDwSui",
                    password:"$2a$12$By8zKifvRcfxTbabZJ5ssOsheOLdAxA2p6/pdaNvv1xy1aHucPm0u"
                }
            };
        }
    };

    
});