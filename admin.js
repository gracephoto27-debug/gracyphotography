"use strict";
(() => {
  const OWNER = "gracephoto27-debug";
  const REPO = "gracyphotography";
  const BRANCH = "main";
  const API = "https://api.github.com";
  const REPO_URL = API + "/repos/" + OWNER + "/" + REPO;
  const loginScreen = document.getElementById("loginScreen");
  const adminApp = document.getElementById("adminApp");
  const connectForm = document.getElementById("connectForm");
  const usernameInput = document.getElementById("adminUsername");
  const passwordInput = document.getElementById("adminPassword");
  const connectButton = document.getElementById("connectButton");
  const loginStatus = document.getElementById("loginStatus");
  const toast = document.getElementById("adminToast");
  let manifest = null;
  let currentImageCategory = "wedding";
  let toastTimer = null;

  const imageGroups = [
    {id:"wedding",name:"Wedding & Reception",prefix:"wedding-",folder:"assets/portfolio/wedding-reception/",count:36},
    {id:"faith",name:"Christian & Muslim Wedding",prefix:"faith-wedding-",folder:"assets/portfolio/christian-muslim-wedding/",count:6},
    {id:"couple",name:"Pre & Post-Wedding",prefix:"couple-",folder:"assets/portfolio/pre-post-wedding/",count:10},
    {id:"baby",name:"Baby Photography",prefix:"baby-",folder:"assets/portfolio/baby-shoot/",count:11},
    {id:"maternity",name:"Maternity Photography",prefix:"maternity-",folder:"assets/portfolio/maternity-shoot/",count:19},
    {id:"housewarming",name:"Housewarming & Grahapravesam",prefix:"housewarming-",folder:"assets/portfolio/housewarming-grahapravesam/",count:10},
    {id:"puberty",name:"Puberty Photography",prefix:"puberty-",folder:"assets/portfolio/puberty-shoot/",count:10}
  ];
  const homeSlots = [
    {label:"Homepage Hero — Slide 01",path:"assets/wedding-feature.png",note:"Also used as Featured Gallery image 01.",shared:true},
    {label:"Homepage Hero — Slide 02",path:"assets/hero-slide-02.jpg"},
    {label:"Homepage Hero — Slide 03",path:"assets/hero-slide-03.jpg"}
  ];
  const gallerySlots = [
    {label:"Featured Gallery — Image 02",path:"assets/gallery/gallery-02-couple.jpg"},
    {label:"Featured Gallery — Image 03",path:"assets/gallery/gallery-03-bridal.jpg"},
    {label:"Featured Gallery — Image 04",path:"assets/gallery/gallery-04-baby.jpg"},
    {label:"Featured Gallery — Image 05",path:"assets/gallery/gallery-05-maternity.jpg"},
    {label:"Featured Gallery — Image 06",path:"assets/gallery/gallery-06-family.jpg"}
  ];
  const brandSlots = [
    {label:"Website Header & Footer Logo",path:"assets/grace-photography-logo.png"}
  ];
  const allSlots = () => homeSlots.concat(gallerySlots, brandSlots, ...imageGroups.map(group =>
    Array.from({length:group.count},(_,i)=>({
      label:group.name + " — Image " + String(i+1).padStart(2,"0"),
      path:group.folder + group.prefix + String(i+1).padStart(2,"0") + ".jpg",
      category:group.id
    }))
  ));
  const imageTotal = allSlots().length;

  function setLoginStatus(message,success){
    loginStatus.textContent = message || "";
    loginStatus.classList.toggle("success",!!success);
  }
  function showToast(message,isError){
    toast.textContent = message;
    toast.classList.toggle("error",!!isError);
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(()=>toast.classList.remove("show"),5000);
  }
  function authHeaders(){
    return {
      "Accept":"application/vnd.github+json",
      "X-GitHub-Api-Version":"2022-11-28"
    };
  }
  async function githubRequest(url,options){
    const parsed = new URL(url,window.location.href);
    const prefix = new URL(REPO_URL).pathname + "/contents/";
    if(!parsed.pathname.startsWith(prefix))throw new Error("This admin action is not permitted.");
    const assetPath = parsed.pathname.slice(prefix.length).split("/").map(part=>decodeURIComponent(part)).join("/");
    const proxyUrl = "/api/admin-github?path=" + encodeURIComponent(assetPath);
    const opts = options || {};
    opts.headers = Object.assign({},authHeaders(),opts.headers || {});
    const response = await fetch(proxyUrl,Object.assign({},opts,{credentials:"same-origin"}));
    const bodyText = await response.text();
    let body = null;
    try{body = bodyText ? JSON.parse(bodyText) : null;}catch(_e){body = {message:bodyText};}
    if(!response.ok){
      const detail = body && body.message ? body.message : (body && body.error ? body.error : ("HTTP " + response.status));
      throw new Error(detail);
    }
    return body;
  }
  async function openAdmin(user){
    document.getElementById("connectedUser").textContent = "@" + user;
    document.getElementById("settingsUser").textContent = "@" + user;
    loginScreen.hidden = true;
    adminApp.hidden = false;
    await loadVideos();
    renderHomeImages();
    renderGalleryImages();
    renderImageTabs();
    updateDashboard();
    showPage("dashboard");
    showToast("Signed in securely. Connected to " + OWNER + "/" + REPO + ".");
  }
  async function connect(username,password){
    setLoginStatus("Checking admin sign-in…",true);
    connectButton.disabled = true;
    try{
      const response = await fetch("/api/admin-auth",{
        method:"POST",
        credentials:"same-origin",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:"login",username:username,password:password})
      });
      const result = await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(result.error || "Could not sign in.");
      passwordInput.value = "";
      await openAdmin(result.user || username);
    }catch(error){
      setLoginStatus(error.message || "Could not sign in.",false);
    }finally{
      connectButton.disabled = false;
    }
  }
  async function restoreSession(){
    try{
      const response = await fetch("/api/admin-auth",{credentials:"same-origin",cache:"no-store"});
      const result = await response.json().catch(()=>({}));
      if(response.ok && result.authenticated)await openAdmin(result.user || "Admin");
    }catch(_error){}
  }
  async function signOut(){
    try{
      await fetch("/api/admin-auth",{
        method:"POST",
        credentials:"same-origin",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:"logout"})
      });
    }catch(_error){}
    adminApp.hidden = true;
    loginScreen.hidden = false;
    passwordInput.value = "";
    setLoginStatus("Signed out.",true);
  }
  function pathUrl(path){
    return REPO_URL + "/contents/" + path.split("/").map(encodeURIComponent).join("/") + "?ref=" + BRANCH;
  }
  function rawUrl(path){
    return "https://raw.githubusercontent.com/" + OWNER + "/" + REPO + "/" + BRANCH + "/" + path;
  }
  async function getFileMeta(path){
    try{return await githubRequest(pathUrl(path));}
    catch(error){
      if(String(error.message).includes("Not Found"))return null;
      throw error;
    }
  }
  function bytesToBase64(bytes){
    let binary = "";
    const chunk = 0x8000;
    for(let i=0;i<bytes.length;i+=chunk){
      binary += String.fromCharCode.apply(null,bytes.subarray(i,Math.min(i+chunk,bytes.length)));
    }
    return btoa(binary);
  }
  function textToBase64(text){
    return bytesToBase64(new TextEncoder().encode(text));
  }
  function base64ToText(content){
    const binary = atob(content.replace(/\n/g,""));
    const bytes = new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++)bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  async function saveTextFile(path,text,message){
    const previous = await getFileMeta(path);
    const payload = {message:message,content:textToBase64(text),branch:BRANCH};
    if(previous && previous.sha)payload.sha = previous.sha;
    await githubRequest(REPO_URL + "/contents/" + path.split("/").map(encodeURIComponent).join("/"),{
      method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)
    });
  }
  async function imageBlobForSlot(file,path){
    if(!file || !file.type || !file.type.startsWith("image/"))throw new Error("Choose an image file.");
    if(file.type==="image/gif" || file.type==="image/svg+xml")throw new Error("Use JPG, PNG or WebP images.");
    let bitmap;
    try{bitmap = await createImageBitmap(file);}catch(_e){throw new Error("This browser could not read the selected image.");}
    const ext = path.split(".").pop().toLowerCase();
    const mime = ext==="png" ? "image/png" : (ext==="webp" ? "image/webp" : "image/jpeg");
    const maxEdge = 2600;
    const scale = Math.min(1,maxEdge/Math.max(bitmap.width,bitmap.height));
    const width = Math.max(1,Math.round(bitmap.width*scale));
    const height = Math.max(1,Math.round(bitmap.height*scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if(mime==="image/jpeg"){ctx.fillStyle="#ffffff";ctx.fillRect(0,0,width,height);}
    ctx.drawImage(bitmap,0,0,width,height);
    bitmap.close();
    const blob = await new Promise(resolve=>canvas.toBlob(resolve,mime,mime==="image/jpeg"||mime==="image/webp"?0.9:undefined));
    if(!blob)throw new Error("Image conversion failed. Try another file.");
    if(blob.size>3*1024*1024)throw new Error("The optimized image is larger than 3 MB. Choose a smaller image.");
    const data = new Uint8Array(await blob.arrayBuffer());
    return {content:bytesToBase64(data),size:blob.size};
  }
  async function replaceImage(slot,file,card){
    const button = card.querySelector(".replace-button");
    button.disabled = true;
    button.textContent = "Preparing…";
    try{
      const encoded = await imageBlobForSlot(file,slot.path);
      const previous = await getFileMeta(slot.path);
      const payload = {message:"Admin portal: replace " + slot.path,content:encoded.content,branch:BRANCH};
      if(previous && previous.sha)payload.sha = previous.sha;
      button.textContent = "Uploading…";
      await githubRequest(REPO_URL + "/contents/" + slot.path.split("/").map(encodeURIComponent).join("/"),{
        method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)
      });
      let image = card.querySelector(".media-preview img");
      const preview = card.querySelector(".media-preview");
      if(!image){
        image = document.createElement("img");
        image.alt = slot.label;
        image.loading = "lazy";
        preview.appendChild(image);
      }
      preview.classList.remove("media-missing");
      image.src = rawUrl(slot.path) + "?updated=" + Date.now();
      showToast("Updated " + slot.path + ". Vercel will publish the commit.");
    }catch(error){
      showToast("Upload failed: " + error.message,true);
    }finally{
      button.disabled = false;
      button.textContent = "Replace";
      const input = card.querySelector("input[type=file]");
      if(input)input.value = "";
    }
  }
  async function removeImage(slot,card){
    if(slot.shared || !window.confirm("Remove " + slot.path + " from the repository? The public page will show an empty image slot."))return;
    const removeButton = card.querySelector(".remove-button");
    removeButton.disabled = true;
    try{
      const meta = await getFileMeta(slot.path);
      if(!meta){showToast("This image slot is already empty.");return;}
      await githubRequest(REPO_URL + "/contents/" + slot.path.split("/").map(encodeURIComponent).join("/"),{
        method:"DELETE",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({message:"Admin portal: remove " + slot.path,sha:meta.sha,branch:BRANCH})
      });
      const preview = card.querySelector(".media-preview");
      preview.classList.add("media-missing");
      const image = preview.querySelector("img");
      if(image)image.remove();
      showToast("Removed " + slot.path + " from GitHub.");
    }catch(error){showToast("Remove failed: " + error.message,true);}
    finally{removeButton.disabled=false;}
  }
  function makeMediaCard(slot){
    const card = document.createElement("article");
    card.className = "admin-media-card";
    const preview = document.createElement("div");
    preview.className = "media-preview";
    const image = document.createElement("img");
    image.alt = slot.label;
    image.loading = "lazy";
    image.src = rawUrl(slot.path);
    image.addEventListener("error",()=>{preview.classList.add("media-missing");image.remove();},{once:true});
    preview.appendChild(image);
    const meta = document.createElement("div");
    meta.className = "admin-media-meta";
    const name = document.createElement("strong");
    name.textContent = slot.label;
    const live = document.createElement("span");
    live.textContent = "GITHUB";
    meta.append(name,live);
    const path = document.createElement("div");
    path.className = "admin-media-path";
    path.textContent = slot.path;
    const actions = document.createElement("div");
    actions.className = "admin-media-actions";
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = "image/*";
    fileInput.hidden = true;
    const replace = document.createElement("button");
    replace.type = "button";
    replace.className = "replace-button";
    replace.textContent = "Replace";
    replace.addEventListener("click",()=>fileInput.click());
    fileInput.addEventListener("change",()=>{
      if(fileInput.files && fileInput.files[0])replaceImage(slot,fileInput.files[0],card);
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-button remove";
    remove.textContent = slot.shared ? "Shared Slot" : "Remove";
    remove.disabled = !!slot.shared;
    remove.title = slot.shared ? "This image is used in more than one section." : "Remove image file from repository";
    remove.addEventListener("click",()=>removeImage(slot,card));
    actions.append(replace,remove,fileInput);
    card.append(preview,meta,path,actions);
    return card;
  }
  function renderMediaGrid(containerId,slots){
    const container = document.getElementById(containerId);
    container.replaceChildren();
    slots.forEach(slot=>container.appendChild(makeMediaCard(slot)));
  }
  function renderHomeImages(){
    renderMediaGrid("homeImageGrid",homeSlots);
  }
  function renderGalleryImages(){
    renderMediaGrid("homeGalleryGrid",[Object.assign({},homeSlots[0],{label:"Featured Gallery — Image 01 (shared hero and About image)"}),...gallerySlots]);
  }
  function renderImageTabs(){
    const tabs = document.getElementById("imageTabs");
    tabs.replaceChildren();
    const groupList = [{id:"wedding",name:"Wedding & Reception"},...imageGroups.filter(g=>g.id!=="wedding") ,{id:"gallery",name:"Featured Gallery"},{id:"brand",name:"Brand Logo"}];
    groupList.forEach(group=>{
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = group.name;
      button.classList.toggle("active",group.id===currentImageCategory);
      button.addEventListener("click",()=>{
        currentImageCategory = group.id;
        renderImageTabs();
        renderCurrentCollection();
      });
      tabs.appendChild(button);
    });
    renderCurrentCollection();
  }
  function renderCurrentCollection(){
    let slots = [];
    if(currentImageCategory==="gallery")slots = [Object.assign({},homeSlots[0],{label:"Featured Gallery — Image 01 (shared hero and About image)"}),...gallerySlots];
    else if(currentImageCategory==="brand")slots = brandSlots;
    else{
      const group = imageGroups.find(item=>item.id===currentImageCategory);
      if(group)slots = Array.from({length:group.count},(_,i)=>({
        label:group.name + " — Image " + String(i+1).padStart(2,"0"),
        path:group.folder + group.prefix + String(i+1).padStart(2,"0") + ".jpg",
        category:group.id
      }));
    }
    renderMediaGrid("collectionImageGrid",slots);
  }
  function updateDashboard(){
    document.getElementById("imageCount").textContent = imageTotal;
    document.getElementById("videoCount").textContent = "6";
    document.getElementById("dashboardStatus").textContent = "Connected to " + OWNER + "/" + REPO + " on branch " + BRANCH + ".";
  }
  function showPage(page){
    const pageNames = {dashboard:"Admin Dashboard",home:"Home Page Manager",images:"Image Manager",videos:"Video Manager",settings:"Settings"};
    document.getElementById("pageTitle").textContent = pageNames[page] || "Admin Dashboard";
    document.querySelectorAll(".admin-nav button").forEach(button=>button.classList.toggle("active",button.dataset.page===page));
    document.querySelectorAll(".admin-page-panel").forEach(panel=>panel.hidden = panel.id !== "page-" + page);
  }
  document.querySelectorAll(".admin-nav button").forEach(button=>button.addEventListener("click",()=>showPage(button.dataset.page)));
  document.querySelectorAll("[data-open-page]").forEach(button=>button.addEventListener("click",()=>showPage(button.dataset.openPage)));
  document.getElementById("logoutButton").addEventListener("click",signOut);
  document.getElementById("settingsLogoutButton").addEventListener("click",signOut);
  document.getElementById("refreshButton").addEventListener("click",()=>window.location.reload());

  const defaultManifest = {
    version:1,
    videos:[
      {key:"film-01",youtubeId:"xtEa_RnWrok",category:"cinematic",title:"Cinematic Wedding Film"},
      {key:"film-02",youtubeId:"ktrG7TtPiZE",category:"traditional",title:"Traditional Wedding Film"},
      {key:"film-03",youtubeId:"LnfIo56Nj5U",category:"cinematic",title:"Cinematic Film 02"},
      {key:"film-04",youtubeId:"aMRnPY44444",category:"traditional",title:"Traditional Film 02"},
      {key:"film-05",youtubeId:"p0hEffVUulE",category:"cinematic",title:"Cinematic Film 03"},
      {key:"film-06",youtubeId:"9mJ0Jz4MrpQ",category:"traditional",title:"Traditional Film 03"}
    ]
  };
  async function loadVideos(){
    try{
      const item = await getFileMeta("assets/video-manifest.json");
      if(item && item.content)manifest = JSON.parse(base64ToText(item.content));
      else manifest = JSON.parse(JSON.stringify(defaultManifest));
    }catch(error){
      manifest = JSON.parse(JSON.stringify(defaultManifest));
      showToast("Could not load video manifest: " + error.message,true);
    }
    renderVideoEditor();
  }
  function makeField(labelText,value,className){
    const label = document.createElement("label");
    label.textContent = labelText;
    if(className)label.className = className;
    const input = document.createElement("input");
    input.value = value || "";
    label.appendChild(input);
    return {label,input};
  }
  function renderVideoEditor(){
    const editor = document.getElementById("videoEditor");
    editor.replaceChildren();
    (manifest.videos || []).forEach((video,index)=>{
      const card = document.createElement("article");
      card.className = "admin-video-card";
      card.dataset.key = video.key;
      const thumbWrap = document.createElement("div");
      thumbWrap.className = "admin-video-preview";
      const thumb = document.createElement("img");
      thumb.alt = video.title + " thumbnail";
      thumb.loading = "lazy";
      thumb.src = "https://img.youtube.com/vi/" + encodeURIComponent(video.youtubeId) + "/hqdefault.jpg";
      thumbWrap.appendChild(thumb);
      const fields = document.createElement("div");
      fields.className = "admin-video-fields";
      const heading = document.createElement("div");
      heading.className = "wide";
      const headingTitle = document.createElement("strong");
      headingTitle.textContent = "VIDEO SLOT " + String(index+1).padStart(2,"0");
      const headingNote = document.createElement("span");
      headingNote.className = "admin-small";
      headingNote.textContent = " · " + (video.key==="film-01"||video.key==="film-02"?"Shown on homepage and videos page":"Shown on videos page");
      heading.append(headingTitle,headingNote);
      const titleField = makeField("Video title",video.title,"wide");
      titleField.input.dataset.field = "title";
      const urlField = makeField("YouTube URL or video ID", "https://youtu.be/" + video.youtubeId, "wide");
      urlField.input.dataset.field = "youtubeUrl";
      const categoryLabel = document.createElement("label");
      categoryLabel.textContent = "Section";
      const category = document.createElement("select");
      category.dataset.field = "category";
      [["cinematic","Cinematic Video"],["traditional","Traditional Video"]].forEach(pair=>{
        const option = document.createElement("option");
        option.value = pair[0];option.textContent = pair[1];
        category.appendChild(option);
      });
      category.value = video.category;
      categoryLabel.appendChild(category);
      fields.append(heading,titleField.label,urlField.label,categoryLabel);
      card.append(thumbWrap,fields);
      editor.appendChild(card);
    });
  }
  function parseYouTubeId(value){
    const text = String(value || "").trim();
    if(/^[A-Za-z0-9_-]{11}$/.test(text))return text;
    try{
      const url = new URL(text);
      if(url.hostname==="youtu.be")return url.pathname.split("/").filter(Boolean)[0] || "";
      if(url.hostname.endsWith("youtube.com")){
        if(url.searchParams.get("v"))return url.searchParams.get("v");
        const parts = url.pathname.split("/").filter(Boolean);
        const key = parts.findIndex(part=>part==="embed"||part==="shorts"||part==="live");
        if(key>=0)return parts[key+1] || "";
      }
    }catch(_e){}
    return "";
  }
  async function saveVideos(){
    const button = document.getElementById("saveVideosButton");
    const status = document.getElementById("videoSaveStatus");
    button.disabled = true;
    status.textContent = "Validating video links…";
    try{
      const updated = [];
      document.querySelectorAll(".admin-video-card").forEach(card=>{
        const key = card.dataset.key;
        const source = (manifest.videos || []).find(item=>item.key===key);
        const title = card.querySelector('[data-field="title"]').value.trim();
        const url = card.querySelector('[data-field="youtubeUrl"]').value.trim();
        const category = card.querySelector('[data-field="category"]').value;
        const youtubeId = parseYouTubeId(url);
        if(!title)throw new Error("Add a title for " + key + ".");
        if(!/^[A-Za-z0-9_-]{11}$/.test(youtubeId))throw new Error("Enter a valid YouTube video link for " + key + ".");
        updated.push({key:key,youtubeId:youtubeId,category:category,title:title});
      });
      const nextManifest = {version:1,videos:updated};
      status.textContent = "Saving to GitHub…";
      await saveTextFile("assets/video-manifest.json",JSON.stringify(nextManifest,null,2)+"\n","Admin portal: update website video links");
      manifest = nextManifest;
      status.textContent = "Saved. Vercel will publish the updated video links.";
      showToast("All six video links have been saved.");
      renderVideoEditor();
    }catch(error){
      status.textContent = error.message;
      showToast("Could not save videos: " + error.message,true);
    }finally{button.disabled=false;}
  }
  document.getElementById("saveVideosButton").addEventListener("click",saveVideos);

  connectForm.addEventListener("submit",event=>{
    event.preventDefault();
    const username = usernameInput.value.trim();
    const password = passwordInput.value;
    if(!username || !password){
      setLoginStatus("Enter your admin username and password.",false);
      return;
    }
    connect(username,password);
  });
  restoreSession();
  updateDashboard();
})();