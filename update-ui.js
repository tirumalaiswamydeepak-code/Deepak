// V3.2 update integration: no changes to calculation functions or project schema.
nav.push(['SOFTWARE',[['updates32','Update centre']]]);
const renderBefore32=render;
render=function(){
  if(page!=='updates32')return renderBefore32();
  menu();
  $('main').innerHTML=head('Software update centre','Manage releases independently of your HDD projects.')+'<div id="updatePanel32"></div>';
  window.HDDUpdater.render($('updatePanel32'));
};
window.HDDProjectBridge={
  flush:()=>{persist();if(!storageOK)throw Error("Project storage unavailable. Export a JSON backup before proceeding.");},
  snapshot:()=>({version:1,projects:JSON.parse(JSON.stringify(projects)),activeProject:active,catalogue:getCatalogue(),createdAt:new Date().toISOString(),softwareVersion:window.HDDUpdater.version()}),
  healthy:()=>!!document.querySelector('#projectSelect option')&&!document.querySelector('#main h2')?.textContent.includes('Startup failed'),
  go:()=>go('updates32')
};
