const {getApps,initializeApp}=require("firebase-admin/app");
if(!getApps().length)initializeApp();
exports.onHighlightComment=require("./highlightDiscussion.cjs").onHighlightComment;
