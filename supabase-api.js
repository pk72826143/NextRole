window.NextRole = (() => {
 const fields = ['title','category','body','company','location','mode','experience','skills','url','job_type','salary','deadline'];
 const ids = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 let client;
 function connect(){
  if(client)return client;
  const config=window.NEXTROLE_CONFIG;
  if(!config?.url || !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(config.url) || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publishableKey??'')){
   throw Error('Set the Supabase project URL and publishable key in config.js first.');
  }
  if(!window.supabase)throw Error('The sign-in service could not load. Refresh the page and try again.');
  client=window.supabase.createClient(config.url,config.publishableKey);
  return client;
 }
 async function result(query){
  const {data,error}=await query;
  if(error)throw Error(error.code==='23505'?'An existing post already uses that application URL.':error.message);
  return data;
 }
 function show(post){
  const now=new Date().toISOString();
  const indiaToday=new Date(Date.now()+19800000).toISOString().slice(0,10);
  if(post.deadline && post.deadline<indiaToday)return {...post,status:'Closed'};
  if(post.status==='Scheduled' && new Date(post.published_at).toISOString()<=now)return {...post,status:'Published'};
  return post;
 }
 async function identity(){
  const db=connect();
  const {session}=await result(db.auth.getSession());
  if(!session)return {admin:false,signedIn:false};
  const admin=await result(db.rpc('nextrole_is_admin'));
  return {admin,signedIn:true};
 }
 async function save(input){
  const db=connect();
  const post=Object.fromEntries(fields.map(key=>[key,typeof input[key]==='string'?input[key].trim():'']));
  if(!['Job','Article'].includes(input.kind)||!['Draft','Published','Scheduled','Closed'].includes(input.status))throw Error('Invalid post.');
  if(!post.title||!post.category||!post.body)throw Error('Enter a title, category, and description.');
  if(input.kind==='Article')for(const key of fields.slice(3))post[key]='';
  const existing=input.id?await result(db.from('nextrole_posts').select('*').eq('id',input.id).single()):null;
  if(existing && existing.kind!==input.kind)throw Error('The post type cannot be changed.');
  let urlKey=null;
  if(post.url){
   let url;
   try{url=new URL(post.url);}catch{throw Error('Enter a valid application URL.');}
   if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw Error('Use an HTTP or HTTPS application URL.');
   post.url=url.href;
   url.hash='';
   for(const key of [...url.searchParams.keys()])if(/^utm_|^(fbclid|gclid)$/i.test(key))url.searchParams.delete(key);
   url.searchParams.sort();
   urlKey=url.href;
  }
  if(input.kind==='Job' && ['Published','Scheduled'].includes(input.status) && !post.url)throw Error('Add an application URL before publishing.');
  const now=new Date().toISOString();
  let publication=null;
  if(input.status==='Scheduled'){
   const date=new Date(input.published_at);
   if(!Number.isFinite(date.getTime())||date.getTime()<=Date.now())throw Error('Choose a future publication time.');
   publication=date.toISOString();
  } else if(input.status==='Published'){
   const prior=existing?.published_at?new Date(existing.published_at).toISOString():null;
   publication=prior&&prior<=now?prior:now;
  } else if(input.status==='Closed')publication=existing?.published_at??null;
  if(publication && post.deadline && input.status!=='Closed' &&
      post.deadline<new Date(Date.parse(publication)+19800000).toISOString().slice(0,10))throw Error('The deadline falls before publication.');
  const checked=existing && post.url===existing.url?(input.checked?now:existing.link_checked_at):null;
  const data={...post,deadline:post.deadline||null,status:input.status,kind:input.kind,url_key:urlKey,published_at:publication,link_checked_at:checked,updated_at:now};
  const query=existing?db.from('nextrole_posts').update(data).eq('id',existing.id):db.from('nextrole_posts').insert(data);
  return result(query.select('id').single());
 }
 async function request(path,data){
  const db=connect();
  if(path==='/api/session')return identity();
  if(path==='/api/admin/posts'){
   if(data)return save(data);
   const [posts,reports]=await Promise.all([
    result(db.from('nextrole_posts').select('*').order('updated_at',{ascending:false})),
    result(db.from('nextrole_reports').select('post_id,reason,created_at').order('created_at',{ascending:false}).limit(100))
   ]);
   return {posts:posts.map(show),reports:reports.map(report=>({...report,count:1}))};
  }
  const detail=/^\/api\/post\/(jobs|articles)\/([\w-]+)$/.exec(path);
  if(detail && ids.test(detail[2])){
   const kind=detail[1]==='jobs'?'Job':'Article';
   const post=await result(db.from('nextrole_posts').select('*').eq('id',detail[2]).eq('kind',kind)
      .in('status',['Published','Scheduled','Closed']).lte('published_at',new Date().toISOString()).single());
   return show(post);
  }
  const report=/^\/api\/jobs\/([\w-]+)\/report$/.exec(path);
  if(report && ids.test(report[1]))return result(db.rpc('nextrole_report_job',{job_id:report[1],report_reason:data.reason}));
  if(path==='/api/posts'){
   const rows=await result(db.from('nextrole_posts').select('*').in('status',['Published','Scheduled'])
      .lte('published_at',new Date().toISOString()).order('published_at',{ascending:false}));
   return rows.map(show);
  }
  throw Error('Endpoint unavailable.');
 }
 return {
  request,
  signIn: (email,password)=>result(connect().auth.signInWithPassword({email,password})),
  signOut: ()=>result(connect().auth.signOut())
 };
})();
