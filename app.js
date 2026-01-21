// --- Firebase import ---
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.5.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, updatePassword, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/12.5.0/firebase-auth.js";


// --- Firebase config ---
const firebaseConfig = {
  apiKey: "AIzaSyDfWduk8KAUO9lVb_pmWDofa7codo2qpl0",
  authDomain: "feuerwehr-app-d66da.firebaseapp.com",
  projectId: "feuerwehr-app-d66da",
  storageBucket: "feuerwehr-app-d66da.appspot.com",
  messagingSenderId: "782734352449",
  appId: "1:782734352449:web:ddd9f3464539999191e6c0",
  measurementId: "G-5N8JR73FF5"
};

// --- Initialize Firebase ---
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// --- DOM Elements ---
const loginOverlay = document.getElementById("login-overlay");
const loginForm = document.getElementById("login-form");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const resetPasswordLink = document.getElementById("reset-password-link");

const appDiv = document.getElementById("app");
const navButtons = document.querySelectorAll(".nav-btn");
const sections = document.querySelectorAll(".section");
const btnLogout = document.getElementById("btn-logout");
const profileEmail = document.getElementById("profile-email");
const changePasswordForm = document.getElementById("change-password-form");
const newPasswordInput = document.getElementById("new-password");
const passwordMessage = document.getElementById("password-message");

const hydrantFormPopup = document.getElementById("hydrant-form");
const saveHydrantForm = document.getElementById("save-hydrant-form");
const hydrantNameInput = document.getElementById("hydrant-name");
const hydrantTypeSelect = document.getElementById("hydrant-type");
const btnCancelHydrant = document.getElementById("btn-cancel-hydrant");
const btnAddMode = document.getElementById("btn-add-mode");

// --- Global variables ---
let currentUser = null;
let map;
let hydrantMarkers = new Map();
let addingHydrant = false;
let tempMarker = null;

// --- Administratoren ---
const admins = ["jakob@grasmuck.at", "hallo@hallo.at"]; // <-- hier Admins eintragen
let isAdmin = false;

// --- Leaflet Icons ---
const iconHydrantOber = L.icon({ iconUrl: "https://maps.google.com/mapfiles/ms/icons/blue-dot.png", iconSize:[28,28], iconAnchor:[14,28], popupAnchor:[0,-28] });
const iconHydrantUnter = L.icon({ iconUrl: "https://maps.google.com/mapfiles/ms/icons/ltblue-dot.png", iconSize:[28,28], iconAnchor:[14,28], popupAnchor:[0,-28] });

// --- Zentrale Hydranten-Daten ---
const initialHydrants = [
  { id:"1", name:"Hydrant Nähe Kirche", type:"oberflur", lat:48.006, lng:16.231 },
  { id:"2", name:"Hydrant Park", type:"unterflur", lat:48.004, lng:16.234 },
  { id:"3", name:"Hydrant Hauptstraße", type:"oberflur", lat:48.007, lng:16.229 }
];

// --- Local Storage Helper ---
function saveHydrantsToLocal(hydrants){
  localStorage.setItem("hydrants", JSON.stringify(hydrants));
}
function loadHydrantsFromLocal(){
  const data = localStorage.getItem("hydrants");
  if(!data){
    saveHydrantsToLocal(initialHydrants);
    return [...initialHydrants];
  }
  return JSON.parse(data);
}

// --- Initialize Map ---
function initMap(){
  map = L.map("map").setView([48.005,16.230], 14);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{ maxZoom:19, attribution:'&copy; OpenStreetMap contributors' }).addTo(map);

  const fireStations = [
    { name:"FF Baden-Stadt", lat:48.007954, lng:16.235747, address:"Grabengasse 18" },
    { name:"FF Baden-Weikersdorf", lat:48.007026, lng:16.226006, address:"Helenenstraße 2" },
    { name:"FF Baden-Leesdorf", lat:47.999618, lng:16.250382, address:"Waltersdorfer Straße 34a" },
    { name:"BTF LK Baden", lat:48.001191, lng:16.25437, address:"Rotes Kreuz-Gasse" },
    { name:"FF Pfafstätten", lat:48.01178, lng:16.26712, address:"Josef Stadlmann-Gasse 17" },
    { name:"FF Traiskirchen-Wienersdorf", lat:48.00635, lng:16.285775, address:"Leesdorfer Straße 7" },
  ];

  fireStations.forEach(ff=>{
    L.marker([ff.lat,ff.lng],{ icon:L.icon({ iconUrl:"https://maps.google.com/mapfiles/ms/icons/red-dot.png", iconSize:[32,32], iconAnchor:[16,32]}) })
      .bindPopup(`<strong>${ff.name}</strong><br>${ff.address}`).addTo(map);
  });

  map.on("click", mapClickHandler);

  loadHydrants();
}

// --- Navigation ---
navButtons.forEach(btn=>{
  btn.addEventListener("click", ()=>{
    navButtons.forEach(b=>b.classList.remove("active"));
    btn.classList.add("active");
    sections.forEach(s=>s.classList.remove("active"));
    const target=document.getElementById("section-"+btn.id.split("-")[1]);
    if(target) target.classList.add("active");
    if(btn.id==="nav-map" && map){ setTimeout(()=>{ map.invalidateSize(); map.setView([48.005,16.230],14); },100); }
  });
});

// --- Login ---
loginForm.addEventListener("submit", async e=>{
  e.preventDefault();
  try{
    const userCredential = await signInWithEmailAndPassword(auth,emailInput.value,passwordInput.value);
    currentUser=userCredential.user;
    profileEmail.textContent=currentUser.email;
    isAdmin = admins.includes(currentUser.email); // <-- prüfen ob Admin
    loginOverlay.classList.add("hidden");
    appDiv.classList.remove("hidden");
    if(!map) initMap();
  }catch(err){ alert("Login fehlgeschlagen: "+err.message); }
});

// --- Passwort zurücksetzen ---
if(resetPasswordLink){
  resetPasswordLink.addEventListener("click", async e=>{
    e.preventDefault();
    const email = emailInput.value.trim();
    if(!email){ alert("Bitte zuerst E-Mail eingeben."); return; }
    try{
      await sendPasswordResetEmail(auth,email);
      alert("E-Mail zum Zurücksetzen des Passworts wurde gesendet!");
    }catch(err){ alert("Fehler: "+err.message); }
  });
}

// --- Logout ---
btnLogout.addEventListener("click", async ()=>{
  await signOut(auth);
  currentUser=null;
  isAdmin=false;
  loginOverlay.classList.remove("hidden");
  appDiv.classList.add("hidden");
});

// --- Auth State ---
onAuthStateChanged(auth,user=>{
  if(user){
    currentUser=user;
    profileEmail.textContent=user.email;
    isAdmin = admins.includes(user.email);
    loginOverlay.classList.add("hidden");
    appDiv.classList.remove("hidden");
    if(!map) initMap();
  }else{
    currentUser=null;
    isAdmin=false;
    loginOverlay.classList.remove("hidden");
    appDiv.classList.add("hidden");
  }
});

// --- Passwort ändern ---
changePasswordForm.addEventListener("submit", async e=>{
  e.preventDefault();
  const newPass=newPasswordInput.value.trim();
  if(!newPass||newPass.length<6){ passwordMessage.textContent="Passwort muss mindestens 6 Zeichen haben."; return; }
  try{ await updatePassword(currentUser,newPass); passwordMessage.textContent="Passwort erfolgreich geändert!"; newPasswordInput.value=""; }
  catch(err){ passwordMessage.textContent="Fehler: "+err.message; }
});

// --- Add Hydrant Mode ---
btnAddMode.addEventListener("click",()=>{ 
  if(!isAdmin){ alert("Nur Admins können Hydranten hinzufügen."); return; }
  addingHydrant=!addingHydrant; 
  btnAddMode.textContent=addingHydrant?"Klicken zum Platzieren":"Hydrant hinzufügen"; 
});

// --- Map Click Handler ---
function mapClickHandler(e){
  if(!addingHydrant||!currentUser) return;
  if(tempMarker) map.removeLayer(tempMarker);
  const selectedType=hydrantTypeSelect.value||"oberflur";
  const icon=selectedType==="unterflur"?iconHydrantUnter:iconHydrantOber;
  tempMarker=L.marker(e.latlng,{icon}).addTo(map);
  hydrantFormPopup.classList.remove("hidden");
  map.setView(e.latlng,16);
}

// --- Cancel Hydrant ---
btnCancelHydrant.addEventListener("click",()=>{
  hydrantFormPopup.classList.add("hidden");
  if(tempMarker){ map.removeLayer(tempMarker); tempMarker=null; }
});

// --- Save Hydrant ---
saveHydrantForm.addEventListener("submit", e=>{
  e.preventDefault();
  if(!tempMarker) return;

  const name = hydrantNameInput.value.trim() || "Hydrant";
  const type = hydrantTypeSelect.value || "oberflur";
  const lat = tempMarker.getLatLng().lat;
  const lng = tempMarker.getLatLng().lng;

  let hydrants = loadHydrantsFromLocal();
  const id = Date.now().toString();
  hydrants.push({ id, name, type, lat, lng });
  saveHydrantsToLocal(hydrants);

  renderHydrant({ id, data: { name, type, lat, lng } });

  hydrantFormPopup.classList.add("hidden");
  map.removeLayer(tempMarker);
  tempMarker = null;
  hydrantNameInput.value = "";
  hydrantTypeSelect.value = "oberflur";
});

// --- Load Hydrants ---
function loadHydrants(){
  hydrantMarkers.forEach(marker => map.removeLayer(marker));
  hydrantMarkers.clear();

  const hydrants = loadHydrantsFromLocal();
  hydrants.forEach(h => renderHydrant({ id: h.id, data: h }));
}

// --- Render Hydrant ---
function renderHydrant(doc){
  const data = doc.data || doc;
  const id = doc.id;
  const lat = data.lat;
  const lng = data.lng;
  const type = data.type || "oberflur";
  const name = data.name || "";

  const icon = type === "unterflur" ? iconHydrantUnter : iconHydrantOber;
  const marker = L.marker([lat,lng], {icon}).addTo(map);

  let popupHtml = `<strong>${name}</strong><br>Typ: ${type}`;
  
  // --- Nur Admins sehen Edit/Löschen ---
  if(isAdmin){
      popupHtml += `<br>
      <button class="popup-btn edit" onclick="editHydrant('${id}')">Bearbeiten</button>
      <button class="popup-btn delete" onclick="deleteHydrant('${id}')">Löschen</button>`;
  }

  marker.bindPopup(popupHtml);
  hydrantMarkers.set(id, marker);
}

// --- Delete Hydrant ---
window.deleteHydrant = function(id){
  if(!isAdmin){ alert("Nur Admins können Hydranten löschen."); return; }

  if(!confirm("Hydrant wirklich löschen?")) return;

  if(hydrantMarkers.has(id)){
    map.removeLayer(hydrantMarkers.get(id));
    hydrantMarkers.delete(id);
  }

  let hydrants = loadHydrantsFromLocal();
  hydrants = hydrants.filter(h => h.id !== id);
  saveHydrantsToLocal(hydrants);
};

// --- Edit Hydrant (optional) ---
window.editHydrant = function(id){
  if(!isAdmin){ alert("Nur Admins können Hydranten bearbeiten."); return; }
  const hydrants = loadHydrantsFromLocal();
  const hydrant = hydrants.find(h => h.id === id);
  if(!hydrant) return;

  hydrantNameInput.value = hydrant.name;
  hydrantTypeSelect.value = hydrant.type;
  tempMarker = hydrantMarkers.get(id);
  hydrantFormPopup.classList.remove("hidden");

  // Beim Speichern wird bestehender Marker überschrieben
};
