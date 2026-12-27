(() => {
  const $=id=>document.getElementById(id);
  const req=(path,opts)=>window.RuachAdmin.request(path,opts);
  const api=window.RuachAPI;
  let user=null, generation=0, saving=false;
  const forms=['username-form','email-form','password-form'];
  function message(id,text='',kind=''){const n=$(id);n.textContent=text;n.dataset.kind=kind;}
  function disable(value){for(const id of forms)for(const field of $(id).elements)field.disabled=value;}
  function resetPasswords(){for(const id of ['email-current-password','account-old-password','account-new-password','account-confirm-password']){$(id).value='';$(id).type='password';}$('account-show-passwords').checked=false;}
  function paint(data){user=data;const name=typeof data.user_metadata?.username==='string'?data.user_metadata.username:'';$('account-username').value=name;$('account-name').textContent=name||'Administrator';$('account-avatar').textContent=(name||'R').slice(0,1).toUpperCase();$('account-current-email').textContent=data.email||'';$('account-pending-email').hidden=!data.new_email;$('account-pending-email').textContent=data.new_email?'Pending confirmation: '+data.new_email:'';}
  function close(){generation++;user=null;saving=false;disable(false);for(const id of forms)$(id).reset();resetPasswords();$('account-forms').hidden=true;$('account-retry').hidden=true;$('account-name').textContent='Administrator';$('account-avatar').textContent='R';$('account-current-email').textContent='';$('account-pending-email').hidden=true;$('account-pending-email').textContent='';for(const id of ['account-status','username-status','email-status','password-status'])message(id);}
  async function open(){close();const ticket=generation;message('account-status','Loading account…');try{const data=await req('/auth/v1/user');if(ticket!==generation)return;if(!data?.id||!data.email)throw Error('Account details unavailable. Sign in again.');paint(data);$('account-forms').hidden=false;message('account-status');}catch(e){if(ticket===generation){message('account-status',e.message,'error');$('account-retry').hidden=false;}}}
  async function action(id,fn){if(saving||!user)return;const ticket=generation;saving=true;disable(true);message(id,'Saving…');try{await fn(ticket);}catch(e){if(ticket===generation)message(id,e.message,'error');}finally{if(ticket===generation){saving=false;disable(false);resetPasswords();}}}
  // Recheck the existing email and password using Auth and confirm the same user ID.
  // The newly issued session is temporary, not persisted in browser storage.
  async function fresh(password,ticket,fn){
    const expected=user.id, email=user.email;
    let session;
    try{
      session=await api.request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});
      if(!session?.access_token||session.user?.id!==expected)throw Error('Account verification failed. Sign in again.');
      if(ticket!==generation)return;
      return await fn(session.access_token);
    }finally{
      if(session?.access_token)try{await api.request('/auth/v1/logout?scope=local',{method:'POST',token:session.access_token});}catch{}
    }
  }
  $('account-retry').onclick=open;
  $('username-form').onsubmit=e=>{e.preventDefault();const username=$('account-username').value.trim();if(username.length<2||username.length>40||username.includes('@')){message('username-status','Enter a username between 2 and 40 characters without @.','error');return;}action('username-status',async ticket=>{const data=await req('/auth/v1/user',{method:'PUT',body:{data:{username}}});if(ticket!==generation)return;paint(data);message('username-status','Username updated.','success');});};
  $('email-form').onsubmit=e=>{e.preventDefault();if(!user)return;const email=$('account-new-email').value.trim();const password=$('email-current-password').value;if(email.toLowerCase()===user.email.toLowerCase()){message('email-status','Enter a different email address.','error');return;}action('email-status',async ticket=>{
    const url=location.origin+'/MisterHODLake';
    const data=await fresh(password,ticket,token=>api.request('/auth/v1/user?redirect_to='+encodeURIComponent(url),{method:'PUT',token,body:{email}}));
    if(ticket!==generation)return;paint(data);$('account-new-email').value='';
    message('email-status',data.email?.toLowerCase()===email.toLowerCase()?'Email updated. Use the new address next time you sign in.':'Check both your current and new inboxes. Follow the confirmation links required by Supabase, then sign in again with the new address.','success');
  });};
  $('password-form').onsubmit=e=>{e.preventDefault();const current=$('account-old-password').value,password=$('account-new-password').value,confirmation=$('account-confirm-password').value;if(password.length<12){message('password-status','Use at least 12 characters.','error');return;}if(password!==confirmation){message('password-status','The new passwords do not match.','error');return;}if(password===current){message('password-status','Choose a different password.','error');return;}
    action('password-status',async ticket=>{
      await fresh(current,ticket,token=>api.request('/auth/v1/user',{method:'PUT',token,body:{password,current_password:current}}));
      if(ticket!==generation)return;
      resetPasswords();
      await $('logout').onclick();
      if($('workspace').hidden)$('notice').textContent='Password changed. Sign in with your new password.';
    });
  };
  $('account-show-passwords').onchange=()=>{for(const id of ['account-old-password','account-new-password','account-confirm-password'])$(id).type=$('account-show-passwords').checked?'text':'password';};
  window.RuachAccount={open,close,busy:()=>saving};
  // Email verification is handled by Supabase. Never adopt tokens from a link.
  // Remove auth fragments immediately and let the admin use the normal login.
  const hash=new URLSearchParams(location.hash.slice(1));
  if(hash.has('access_token')||hash.has('error_description'))history.replaceState(null,'',location.pathname+location.search);
})();
