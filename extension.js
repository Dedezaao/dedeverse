import St from 'gi://St';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';
import Soup from 'gi://Soup?version=3.0';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

export default class DedeVerse extends Extension {
    enable() {
        this._cancel = new Gio.Cancellable();
        this._http = new Soup.Session({timeout:10});
        this._menu = Main.panel.statusArea.dateMenu.menu;
        this._root = new St.BoxLayout({vertical:true, style_class:'dv-root'});
        try {
            const columns = new St.BoxLayout({style_class:'dv-columns'});
            const left = new St.BoxLayout({vertical:true,style_class:'dv-column',x_expand:true});
            const right = new St.BoxLayout({vertical:true,style_class:'dv-column',x_expand:true});
            columns.add_child(left); columns.add_child(right);
            this._root.add_child(columns);
            const header = new St.BoxLayout({style_class:'dv-header',vertical:true});
            const portrait = new St.Bin({style_class:'dv-portrait',x_expand:true});
            const hero=Gio.File.new_for_path(this.path+'/assets/hero.png');
            const avatar=Gio.File.new_for_path(this.path+'/assets/avatar.webp');
            if(hero.query_exists(null))
                portrait.set_style('background-image: url("'+hero.get_uri()+'"); background-size: contain; background-repeat: no-repeat;');
            else if (avatar.query_exists(null))
                portrait.set_style('background-image: url("'+avatar.get_uri()+'"); background-size: cover;');
            else portrait.set_child(new St.Icon({icon_name:'avatar-default-symbolic',icon_size:90}));
            header.add_child(portrait);
            const identity = new St.BoxLayout({vertical:true});
            identity.add_child(new St.Label({text:'DEDEVERSE',style_class:'dv-title'}));
            identity.add_child(new St.Label({text:'EARTH 1610 // COMIC MISSIONS',style_class:'dv-kicker'}));
            this._clock = new St.Label({style_class:'dv-clock'});
            
            if(!hero.query_exists(null))header.add_child(identity);else identity.destroy();
            left.add_child(header);
            const time = this._card('',right);
            time.get_first_child().hide();
            this._weekday=new St.Label({style_class:'dv-weekday',x_align:Clutter.ActorAlign.CENTER});time.add_child(this._weekday);
            time.add_style_class_name('dv-time');
            this._digitRow=new St.BoxLayout({style_class:'dv-digits',x_align:Clutter.ActorAlign.CENTER});
            time.add_child(this._digitRow);
            time.add_child(this._clock);
            this._date = new St.Label({style_class:'dv-date',x_align:Clutter.ActorAlign.CENTER});
            time.add_child(this._date);
            this._calendarCard=this._card('CALENDÁRIO',right);
            this._month=new Date();this._month.setDate(1);
            this._calendarBody=new St.BoxLayout({vertical:true,style_class:'dv-calendar'});
            this._calendarCard.add_child(this._calendarBody);this._renderCalendar();
            const media = this._card('Spotify',left);media.add_style_class_name('dv-spotify');
            const song = new St.BoxLayout({style_class:'dv-row'});
            this._art = new St.Icon({icon_name:'audio-x-generic-symbolic',icon_size:116,style_class:'dv-art'});
            song.add_child(this._art);
            const details = new St.BoxLayout({vertical:true,x_expand:true,y_align:Clutter.ActorAlign.CENTER,style_class:'dv-song'});
            song.add_child(details);media.add_child(song);
            this._track = new St.Label({text:'Spotify desconectado',style_class:'dv-track'});
            this._track.clutter_text.ellipsize = Pango.EllipsizeMode.END;
            details.add_child(this._track);
            this._artist = new St.Label({text:''});
            this._artist.clutter_text.ellipsize = Pango.EllipsizeMode.END;
            details.add_child(this._artist);
            this._playStatus = new St.Label({style_class:'dv-muted'});details.add_child(this._playStatus);
            const controls = new St.BoxLayout({style_class:'dv-player-controls',x_align:Clutter.ActorAlign.CENTER});
            this._shuffleButton=this._iconButton(controls,'media-playlist-shuffle-symbolic','Aleatório',()=>this._toggleMediaProperty('Shuffle'));this._shuffleButton.x_expand=false;this._shuffleButton.hide();
            for (const [label,method] of [['media-skip-backward-symbolic','Previous'],['media-playback-start-symbolic','PlayPause'],['media-skip-forward-symbolic','Next']]) {
                const button=this._iconButton(controls,label,method,()=>this._mediaCall(method));
                button.x_expand=false;if(method==='PlayPause'){this._playIcon=button.get_child();button.add_style_class_name('dv-play-main');}
            }
            
            this._repeatButton=this._iconButton(controls,'media-playlist-repeat-symbolic','Repetir',()=>this._toggleMediaProperty('LoopStatus'));this._repeatButton.x_expand=false;this._repeatButton.hide();
            this._progress=this._makeMeter(media);this._progress.bar.add_style_class_name('dv-player-meter');
            const times=new St.BoxLayout({style_class:'dv-row'});
            this._positionLabel=new St.Label({text:'—',style_class:'dv-muted',x_expand:true});
            this._durationLabel=new St.Label({text:'—',style_class:'dv-muted'});
            times.add_child(this._positionLabel);times.add_child(this._durationLabel);media.add_child(times);media.add_child(controls);
            // Independent notification actors; never move native GNOME actors.
            try {
                const card=this._card('',left);
                card.get_first_child().hide();
                card.add_style_class_name('dv-notifications');
                const heading=new St.BoxLayout({style_class:'dv-notification-heading'});
                heading.add_child(new St.Icon({icon_name:'preferences-system-notifications-symbolic',icon_size:20,y_align:Clutter.ActorAlign.CENTER}));
                heading.add_child(new St.Label({text:'Notificações',style_class:'dv-notification-title',x_expand:true,y_align:Clutter.ActorAlign.CENTER}));
                this._notificationHeading=new St.Label({text:'0',style_class:'dv-notification-badge',y_align:Clutter.ActorAlign.CENTER});
                heading.add_child(this._notificationHeading);card.add_child(heading);
                this._notificationScroll=new St.ScrollView({style_class:'dv-notification-scroll',height:100,x_expand:true,overlay_scrollbars:true,hscrollbar_policy:St.PolicyType.NEVER,vscrollbar_policy:St.PolicyType.AUTOMATIC});
                this._notificationList=new St.BoxLayout({vertical:true,style_class:'dv-notification-list',x_expand:true});
                this._notificationScroll.set_child(this._notificationList);card.add_child(this._notificationScroll);
                this._notificationExpanded=false;
                this._notificationExpand=new St.Button({label:'Expandir notificações',style_class:'dv-notification-expand',can_focus:true,reactive:true});
                this._notificationExpand.connect('clicked',()=>{
                    this._notificationExpanded=!this._notificationExpanded;
                    this._notificationScroll.height=this._notificationExpanded?180:100;
                    this._notificationExpand.label=this._notificationExpanded?'Recolher notificações':'Expandir notificações';
                });
                card.add_child(this._notificationExpand);
                this._iconCacheDir=GLib.build_filenamev([GLib.get_user_cache_dir(),'dedeverse','icons']);
                this._iconRemoteEnabled=Gio.File.new_for_path(GLib.build_filenamev([GLib.get_user_config_dir(),'dedeverse','enable-remote-icons'])).query_exists(null);
                this._iconPending=new Set();this._iconFailed=new Set();this._notificationSignature=null;
            }catch(e){logError(e,'DEDEVERSE: notification card');}
            this._missions=this._card('ACTIVE MISSIONS',right);
            this._projectPath=GLib.build_filenamev([GLib.get_user_config_dir(),'dedeverse','projects.json']);
            this._projects=[];this._showDone=false;
            this._loadProjects();
            this._projectList=new St.BoxLayout({vertical:true,style_class:'dv-calendar'});
            this._missions.add_child(this._projectList);
            const missionActions=new St.BoxLayout({style_class:'dv-row'});
            this._button(missionActions,'+ Novo',()=>this._editProject(-1));
            this._button(missionActions,'Ativos / concluídos',()=>{this._showDone=!this._showDone;this._renderProjects();});
            this._missions.add_child(missionActions);
            this._editor=new St.BoxLayout({vertical:true,style_class:'dv-calendar'});this._missions.add_child(this._editor);
            this._renderProjects();
            const links = new St.BoxLayout({style_class:'dv-dock',x_align:Clutter.ActorAlign.CENTER});
            for (const [label,url,icon] of [['ChatGPT','https://chatgpt.com/','system-search-symbolic'],['Agenda','https://calendar.google.com/','x-office-calendar-symbolic'],['Gmail','https://mail.google.com/','mail-unread-symbolic'],['GitHub','https://github.com/','applications-development-symbolic'],['Spotify','https://open.spotify.com/','audio-x-generic-symbolic']]){
                const b=this._iconButton(links,icon,label,()=>{this._menu.close();try { Gio.AppInfo.launch_default_for_uri(url,null); } catch(e){logError(e);}});b.x_expand=false;
                const dockIcons={ChatGPT:'chatgpt',GitHub:'github',Gmail:'gmail',Spotify:'spotify',Agenda:'agenda'};
                const file=Gio.File.new_for_path(this.path+'/assets/icons/'+dockIcons[label]+'.svg');
                if(file.query_exists(null))b.get_child().gicon=new Gio.FileIcon({file});
            }
            right.add_child(links);
            const nativeButton = new St.Button({label:'Agenda e notificações do GNOME  ▾',style_class:'dv-button',can_focus:true});
            this._root.add_child(nativeButton);
            this._native = this._menu.box.get_children().map(actor=>({actor,visible:actor.visible}));
            // Keep native actors intact; expose them on demand.
            this._native.forEach(({actor})=>actor.hide());
            this._nativeOpen=false;
            const settings=this._iconButton(links,'emblem-system-symbolic','Configurações do GNOME',()=>{this._menu.close();try{Gio.Subprocess.new(['gnome-control-center'],Gio.SubprocessFlags.NONE);}catch(e){try{Gio.Subprocess.new(['gnome-control-center'],Gio.SubprocessFlags.NONE);}catch(err){Main.notify('DEDEVERSE','Configurações indisponíveis');}}});settings.x_expand=false;
            nativeButton.connect('clicked',()=>{
                this._nativeOpen=!this._nativeOpen;
                for(const {actor,visible} of this._native)actor.visible=this._nativeOpen&&visible;
                nativeButton.label='Agenda e notificações do GNOME '+(this._nativeOpen?'▴':'▾');
            });
            this._menu.box.add_style_class_name('dv-menu');
            this._menu.box.add_style_class_name('dv-native-theme');
            this._remaining=1500; this._deadline=0;
            this._menu.box.insert_child_at_index(this._root,0);
            this._tick();
            this._refreshNotifications();
            this._notificationTimer=GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT,4,()=>{this._refreshNotifications();return GLib.SOURCE_CONTINUE;});
            this._timer=GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT,1,()=>{this._tick();return GLib.SOURCE_CONTINUE;});
            
            this._watch=Gio.bus_watch_name(Gio.BusType.SESSION,'org.mpris.MediaPlayer2.spotify',Gio.BusNameWatcherFlags.NONE,
                ()=>this._connectSpotify(),()=>{this._disconnectSpotify();this._refreshSpotify();});
        } catch(e) {this.disable();throw e;}
    }
    _card(title,parent=this._root) {
        const card=new St.BoxLayout({vertical:true,style_class:'dv-card'});
        card.add_child(new St.Label({text:title,style_class:'dv-kicker'}));
        parent.add_child(card);return card;
    }
    _button(parent,label,action) {
        const button=new St.Button({label,style_class:'dv-button',can_focus:true,reactive:true,x_expand:true});
        button.connect('clicked',action);parent.add_child(button);
    }
    _iconButton(parent,icon,label,action) {
        const button=new St.Button({style_class:'dv-button dv-media-button',can_focus:true,reactive:true,x_expand:true,accessible_name:label});
        button.set_child(new St.Icon({icon_name:icon,icon_size:22}));
        button.connect('clicked',action);parent.add_child(button);return button;
    }
    _meter(key,value) {
        const m=this._meters[key];m.value=Number.isFinite(value)?Math.max(0,Math.min(100,value)):0;
        m.label.text=key+'  '+(Number.isFinite(value)?Math.round(value)+'%':'—');
        m.update(m.value);
    }
    _makeMeter(parent) {
        const bar=new St.Widget({style_class:'dv-meter',layout_manager:new Clutter.FixedLayout(),x_expand:true});
        const fill=new St.Widget({style_class:'dv-fill',height:7,width:0,x:0,y:0});
        bar.add_child(fill);parent.add_child(bar);
        let value=0;
        const update=v=>{value=Math.max(0,Math.min(100,Number(v)||0));fill.width=Math.max(0,bar.width*value/100);};
        bar.connect('notify::width',()=>update(value));
        return {bar,fill,update};
    }
    _renderCalendar() {
        this._calendarBody.destroy_all_children();
        const nav=new St.BoxLayout({style_class:'dv-calendar-nav'});
        this._iconButton(nav,'go-previous-symbolic','Mês anterior',()=>{this._month.setMonth(this._month.getMonth()-1);this._renderCalendar();}).x_expand=false;
        nav.add_child(new St.Label({text:this._month.toLocaleDateString('pt-BR',{month:'long',year:'numeric'}).toUpperCase(),x_expand:true,x_align:Clutter.ActorAlign.CENTER,y_align:Clutter.ActorAlign.CENTER}));
        this._iconButton(nav,'go-next-symbolic','Próximo mês',()=>{this._month.setMonth(this._month.getMonth()+1);this._renderCalendar();}).x_expand=false;
        this._calendarBody.add_child(nav);
        const headings=new St.BoxLayout({style_class:'dv-calendar-row',x_align:Clutter.ActorAlign.CENTER});
        for(const d of ['D','S','T','Q','Q','S','S'])headings.add_child(new St.Label({text:d,style_class:'dv-day dv-muted'}));
        this._calendarBody.add_child(headings);
        const first=new Date(this._month.getFullYear(),this._month.getMonth(),1);
        const today=new Date();
        for(let week=0;week<6;week++){
            const row=new St.BoxLayout({style_class:'dv-calendar-row',x_align:Clutter.ActorAlign.CENTER});
            for(let day=0;day<7;day++){
                const d=new Date(first.getFullYear(),first.getMonth(),1-first.getDay()+week*7+day);
                const same=d.toDateString()===today.toDateString();
                row.add_child(new St.Label({text:String(d.getDate()),style_class:'dv-day'+(same?' dv-today':d.getMonth()!==first.getMonth()?' dv-muted':'')}));
            }
            this._calendarBody.add_child(row);
        }
    }
    _loadProjects() {
        try {
            const file=Gio.File.new_for_path(this._projectPath);
            if(!file.query_exists(null))return;
            const [,bytes]=file.load_contents(null);
            const data=JSON.parse(new TextDecoder().decode(bytes));
            if(!Array.isArray(data))throw new Error('Invalid projects file');
            this._projects=data.filter(p=>p&&typeof p.name==='string');
        }catch(e){this._projectReadError=true;logError(e);}
    }
    _saveProjects() {
        if(this._projectReadError){Main.notify('DEDEVERSE','Arquivo de projetos inválido; alterações não salvas.');return false;}
        try {
            GLib.mkdir_with_parents(GLib.path_get_dirname(this._projectPath),448);
            Gio.File.new_for_path(this._projectPath).replace_contents(new TextEncoder().encode(JSON.stringify(this._projects,null,2)),null,false,Gio.FileCreateFlags.PRIVATE,null);
            return true;
        }catch(e){logError(e);Main.notify('DEDEVERSE','Não foi possível salvar as missões.');return false;}
    }
    _renderProjects() {
        this._projectList.destroy_all_children();
        this._projectList.add_child(new St.Label({text:this._showDone?'CONCLUÍDOS':'EM ANDAMENTO',style_class:'dv-muted'}));
        let count=0;
        this._projects.forEach((p,i)=>{
            if(Boolean(p.done)!==this._showDone)return;
            count++;
            const row=new St.BoxLayout({style_class:'dv-mission'});
            const info=new St.BoxLayout({vertical:true,x_expand:true,y_align:Clutter.ActorAlign.CENTER});
            const label=new St.Label({text:p.name,style_class:'dv-project-name'});label.clutter_text.ellipsize=Pango.EllipsizeMode.END;info.add_child(label);
            if(p.description){const desc=new St.Label({text:p.description,style_class:'dv-muted'});desc.clutter_text.ellipsize=Pango.EllipsizeMode.END;info.add_child(desc);}
            row.add_child(info);
            if(typeof p.url==='string'&&/^https?:\/\//i.test(p.url)){const b=this._iconButton(row,'external-link-symbolic','Abrir projeto',()=>{this._menu.close();try{Gio.AppInfo.launch_default_for_uri(p.url,null);}catch(e){logError(e);}});b.x_expand=false;}
            if(/^#[0-9a-f]{6}$/i.test(p.color??''))row.set_style('border-left-color: '+p.color+';');
            const edit=this._iconButton(row,'document-edit-symbolic','Editar',()=>this._editProject(i));edit.x_expand=false;
            const done=this._iconButton(row,p.done?'edit-undo-symbolic':'emblem-ok-symbolic',p.done?'Reativar':'Concluir',()=>{p.done=!p.done;if(!this._saveProjects())p.done=!p.done;this._renderProjects();});done.x_expand=false;
            this._projectList.add_child(row);
        });
        if(!count)this._projectList.add_child(new St.Label({text:'Nenhuma missão nesta categoria.',style_class:'dv-muted'}));
    }
    _editProject(index) {
        this._editor.destroy_all_children();
        const p=this._projects[index]??{};
        const name=new St.Entry({hint_text:'Nome do projeto',text:p.name??'',can_focus:true,style_class:'dv-entry'});
        const desc=new St.Entry({hint_text:'Descrição',text:p.description??'',can_focus:true,style_class:'dv-entry'});
        const url=new St.Entry({hint_text:'Link HTTPS (opcional)',text:p.url??'',can_focus:true,style_class:'dv-entry'});
        const color=new St.Entry({hint_text:'Cor #RRGGBB',text:p.color??'#a855f7',can_focus:true,style_class:'dv-entry'});
        this._editor.add_child(name);this._editor.add_child(desc);this._editor.add_child(url);this._editor.add_child(color);
        const actions=new St.BoxLayout({style_class:'dv-row'});
        this._button(actions,'Salvar',()=>{
            const n=name.get_text().trim();if(!n)return;
            const link=url.get_text().trim();const hex=color.get_text().trim();if((link&&!/^https?:\/\//i.test(link))||!/^#[0-9a-f]{6}$/i.test(hex)){Main.notify('DEDEVERSE','Informe um link HTTP(S) e cor #RRGGBB válidos.');return;}
            const old=this._projects.slice();
            const item={...p,name:n.slice(0,80),description:desc.get_text().trim().slice(0,120),done:Boolean(p.done),url:link,color:hex};
            if(index<0)this._projects.push(item);else this._projects[index]=item;
            if(!this._saveProjects()){this._projects=old;return;}
            this._editor.destroy_all_children();this._renderProjects();
        });
        this._button(actions,'Cancelar',()=>this._editor.destroy_all_children());this._editor.add_child(actions);
        name.grab_key_focus();
    }
    _toggleFocus() {
        if(this._deadline){this._remaining=Math.max(0,Math.ceil((this._deadline-GLib.get_monotonic_time())/1e6));this._deadline=0;}
        else {if(!this._remaining)this._remaining=1500;this._deadline=GLib.get_monotonic_time()+this._remaining*1e6;}
        this._tick();
    }
    _tick() {
        const now=GLib.DateTime.new_now_local();
        const hhmm=now.format('%H:%M');
        if(this._lastClock!==hhmm){
            this._lastClock=hhmm;this._clock.text=hhmm;
            this._digitRow.destroy_all_children();
            const files=[...hhmm].map(c=>Gio.File.new_for_path(this.path+'/assets/digits/'+(c===':'?'colon':c)+'.png'));
            const ready=files.every(f=>f.query_exists(null));
            this._clock.visible=!ready;this._digitRow.visible=ready;
            if(ready)for(let i=0;i<files.length;i++){
                const glyph=new St.Bin({width:hhmm[i]===':'?32:92,height:104});
                glyph.set_style('background-image: url("'+files[i].get_uri()+'"); background-size: contain; background-repeat: no-repeat;');
                this._digitRow.add_child(glyph);
            }
        }
        const day=now.format('%Y-%m-%d');if(this._lastDay!==day){this._lastDay=day;this._renderCalendar();}
        this._pollPosition();

        this._weekday.text=['SEGUNDA-FEIRA','TERÇA-FEIRA','QUARTA-FEIRA','QUINTA-FEIRA','SEXTA-FEIRA','SÁBADO','DOMINGO'][now.get_day_of_week()-1];
        this._date.text=new Date().toLocaleDateString('pt-BR',{day:'2-digit',month:'long',year:'numeric'}).toUpperCase();

    }
    _brandSlug(app) {
        // Strict allowlist: never transmit arbitrary app names or notification text.
        const names={'whatsapp':'whatsapp','gmail':'gmail','firefox':'firefox','mozilla firefox':'firefox','google chrome':'google-chrome','chrome':'google-chrome','spotify':'spotify','telegram':'telegram','discord':'discord','slack':'slack','github':'github','chatgpt':'chatgpt','google calendar':'google-calendar','google agenda':'google-calendar','microsoft teams':'microsoft-teams','jira':'jira','outlook':'microsoft-outlook','microsoft outlook':'microsoft-outlook'};
        const key=app.trim().toLowerCase();return Object.hasOwn(names,key)?names[key]:null;
    }
    _notificationIcon(source,n,app) {
        const slug=this._brandSlug(app);
        const native=source.icon??n.icon??null;
        // Prefer a native full-colour icon, not a generic symbolic placeholder.
        const names=native instanceof Gio.ThemedIcon?native.get_names():[];
        if(native&&(!names.length||names.some(v=>!v.endsWith('-symbolic')&&!/^(application-x-executable|dialog-information|notification|image-missing)$/.test(v))))return native;
        if(slug){
            const local=Gio.File.new_for_path(this.path+'/assets/icons/'+slug+'.svg');
            const cache=Gio.File.new_for_path(this._iconCacheDir+'/'+slug+'.png');
            if(cache.query_exists(null))return new Gio.FileIcon({file:cache});
            if(local.query_exists(null))return new Gio.FileIcon({file:local});
            this._fetchBrandIcon(slug);
        }
        return native??new Gio.ThemedIcon({name:'preferences-system-notifications-symbolic'});
    }
    _fetchBrandIcon(slug) {
        if(!this._iconRemoteEnabled||!this._http||this._iconPending.has(slug)||this._iconFailed.has(slug))return;
        const pending=this._iconPending,failed=this._iconFailed,cancel=this._cancel,dir=this._iconCacheDir;
        pending.add(slug);
        try{
            const msg=Soup.Message.new('GET','https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/png/'+slug+'.png');
            this._http.send_and_read_async(msg,GLib.PRIORITY_DEFAULT,cancel,(session,res)=>{
                pending.delete(slug);
                try{
                    const bytes=session.send_and_read_finish(res);
                    if(cancel.is_cancelled())return;
                    const data=bytes.get_data();
                    if(msg.get_status()!==200||data.length<8||data.length>524288||![137,80,78,71,13,10,26,10].every((v,i)=>data[i]===v)){failed.add(slug);return;}
                    GLib.mkdir_with_parents(dir,448);
                    Gio.File.new_for_path(dir+'/'+slug+'.png').replace_contents(data,null,false,Gio.FileCreateFlags.PRIVATE,null);
                    this._notificationSignature=null;
                }catch(e){if(!cancel.is_cancelled())failed.add(slug);}
            });
        }catch(e){pending.delete(slug);failed.add(slug);}
    }
    _refreshNotifications() {
        if(!this._notificationList||!this._notificationHeading)return;
        try{
            const entries=[];
            for(const source of Main.messageTray.getSources()){
                for(const n of source.notifications??[]){
                    const app=String(source.title??'GNOME');
                    const stamp=Number(n.datetime?.to_unix?.()??0);
                    const clean=v=>String(v??'').replace(/\s+/g,' ').trim().slice(0,150);
                    entries.push({source,n,app,stamp,title:clean(n.title)||'Nova notificação',body:clean(n.body),unseen:!n.acknowledged});
                }
            }
            entries.sort((a,b)=>b.stamp-a.stamp);
            const now=GLib.DateTime.new_now_local().to_unix();
            const fresh=entries.filter(e=>e.unseen).length;
            this._notificationHeading.text=fresh?fresh+' novas':entries.length+' total';
            const signature=JSON.stringify(entries.map(e=>[e.app,e.title,e.body,e.stamp,e.unseen]));
            if(signature===this._notificationSignature){
                for(const {time,stamp} of this._notificationRows??[])time.text=this._notificationAge(now,stamp);
                return;
            }
            this._notificationSignature=signature;
            this._notificationList.destroy_all_children();this._notificationRows=[];
            if(!entries.length){
                this._notificationList.add_child(new St.Label({text:'Nenhuma notificação',style_class:'dv-muted'}));
                return;
            }
            for(const item of entries){
                const row=new St.BoxLayout({style_class:'dv-notification-row',x_expand:true});
                const icon=new St.Icon({gicon:this._notificationIcon(item.source,item.n,item.app),icon_size:28,y_align:Clutter.ActorAlign.CENTER});
                const details=new St.BoxLayout({vertical:true,x_expand:true,style_class:'dv-notification-details'});
                const title=new St.Label({text:item.app,style_class:'dv-notification-app'});
                const body=new St.Label({text:item.title+(item.body&&item.body!==item.title?' · '+item.body:''),style_class:'dv-notification-body'});
                title.clutter_text.ellipsize=Pango.EllipsizeMode.END;body.clutter_text.ellipsize=Pango.EllipsizeMode.END;
                details.add_child(title);details.add_child(body);
                const time=new St.Label({text:this._notificationAge(now,item.stamp),style_class:'dv-muted',y_align:Clutter.ActorAlign.CENTER});
                row.add_child(icon);row.add_child(details);row.add_child(time);
                this._notificationList.add_child(row);this._notificationRows.push({time,stamp:item.stamp});
            }
        }catch(e){
            this._notificationSignature=null;
            if(!this._notificationError){this._notificationError=true;logError(e,'DEDEVERSE: notification summary');}
        }
    }
    _notificationAge(now,stamp) {
        const mins=Math.max(0,Math.floor((now-stamp)/60));
        return !stamp?'':mins<1?'agora':mins<60?mins+' min':mins<1440?Math.floor(mins/60)+' h':Math.floor(mins/1440)+' d';
    }
    _system() {
        try {
            const read=p=>new TextDecoder().decode(GLib.file_get_contents(p)[1]);
            const cpu=read('/proc/stat').split('\n')[0].trim().split(/\s+/).slice(1,9).map(Number);
            const total=cpu.reduce((a,b)=>a+b,0),idle=cpu[3]+cpu[4];
            const prev=this._cpu;this._cpu=[total,idle];
            const pct=prev&&total>prev[0]?Math.round(100*(1-(idle-prev[1])/(total-prev[0]))):null;
            const mem=read('/proc/meminfo');
            const val=k=>Number(mem.match(new RegExp('^'+k+':\\s+(\\d+)','m'))[1]);
            const ram=Math.round(100*(1-val('MemAvailable')/val('MemTotal')));
            const info=Gio.File.new_for_path(GLib.get_home_dir()).query_filesystem_info('filesystem::size,filesystem::free',null);
            const size=info.get_attribute_uint64('filesystem::size'),free=info.get_attribute_uint64('filesystem::free');
            this._meter('CPU',pct);this._meter('RAM',ram);this._meter('DISCO',size?100*(1-free/size):null);
        }catch(e){for(const key of Object.keys(this._meters))this._meter(key,null);}
    }
    _connectSpotify() {
        this._disconnectSpotify();
        const cancel=this._cancel;
        const generation=this._mediaGeneration;
        Gio.DBusProxy.new_for_bus(Gio.BusType.SESSION,Gio.DBusProxyFlags.DO_NOT_AUTO_START,null,'org.mpris.MediaPlayer2.spotify','/org/mpris/MediaPlayer2','org.mpris.MediaPlayer2.Player',cancel,(_source,result)=>{
            try {
                const proxy=Gio.DBusProxy.new_for_bus_finish(result);
                if(cancel.is_cancelled()||generation!==this._mediaGeneration)return;
                this._proxy=proxy;
                this._proxySignal=proxy.connect('g-properties-changed',()=>this._refreshSpotify());
                this._refreshSpotify();
            }catch(e){if(!cancel.is_cancelled()&&generation===this._mediaGeneration)this._refreshSpotify();}
        });
    }
    _refreshSpotify() {
        if(!this._track)return;
        const data=this._proxy?.get_cached_property('Metadata')?.deep_unpack()??{};
        const get=k=>data[k]?.deep_unpack();
        this._track.text=get('xesam:title')??'Spotify desconectado';
        this._artist.text=(get('xesam:artist')??[]).join(', ') + (get('xesam:album')?'  ·  '+get('xesam:album'):'');
        const status=this._proxy?.get_cached_property('PlaybackStatus')?.deep_unpack();
        this._playStatus.text=status==='Playing'?'REPRODUZINDO':status==='Paused'?'PAUSADO':'OFFLINE';
        this._playIcon.icon_name=status==='Playing'?'media-playback-pause-symbolic':'media-playback-start-symbolic';
        this._duration=Number(get('mpris:length')??0);
        for(const [button,key] of [[this._shuffleButton,'Shuffle'],[this._repeatButton,'LoopStatus']]){
            const v=this._proxy?.get_cached_property(key)?.deep_unpack();
            button.visible=v!==undefined;
            if(v===true||v==='Track'||v==='Playlist')button.add_style_class_name('dv-active');else button.remove_style_class_name('dv-active');
        }
        const url=get('mpris:artUrl')??'';
        if(url!==this._artUrl){this._artUrl=url;this._loadArt(url);}
    }
    _pollPosition() {
        const proxy=this._proxy;
        if(!proxy||!this._duration){this._positionLabel.text='—';this._durationLabel.text='—';this._progress.update(0);return;}
        if(this._positionPending)return;
        const cancel=this._cancel;this._positionPending=true;
        proxy.get_connection().call(proxy.get_name(),proxy.get_object_path(),'org.freedesktop.DBus.Properties','Get',new GLib.Variant('(ss)',['org.mpris.MediaPlayer2.Player','Position']),null,Gio.DBusCallFlags.NO_AUTO_START,1500,cancel,(conn,res)=>{
            if(cancel.is_cancelled())return;
            this._positionPending=false;
            try {
                const [v]=conn.call_finish(res).deep_unpack();
                if(proxy!==this._proxy)return;
                const position=Number(v.deep_unpack());
                const fmt=n=>{const sec=Math.max(0,Math.floor(n/1e6));return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');};
                this._positionLabel.text=fmt(position);this._durationLabel.text=fmt(this._duration);
                this._progress.update(position/this._duration*100);
            }catch(e){}
        });
    }
    _loadArt(url) {
        this._artCancel?.cancel();this._artCancel=new Gio.Cancellable();
        const cancel=this._artCancel;
        this._art.gicon=null;this._art.icon_name='audio-x-generic-symbolic';
        if(url.startsWith('file://')){
            const file=Gio.File.new_for_uri(url);if(file.is_native())this._art.gicon=new Gio.FileIcon({file});return;
        }
        if(!/^https:\/\/i\.scdn\.co\/image\/[a-zA-Z0-9]+$/.test(url))return;
        const msg=Soup.Message.new('GET',url);
        this._http.send_and_read_async(msg,GLib.PRIORITY_DEFAULT,cancel,(session,res)=>{
            try{const bytes=session.send_and_read_finish(res);if(cancel.is_cancelled()||msg.get_status()!==200||bytes.get_size()>4000000)return;
                this._art.gicon=new Gio.BytesIcon({bytes});
            }catch(e){}
        });
    }
    _toggleMediaProperty(key) {
        const proxy=this._proxy;const old=proxy?.get_cached_property(key)?.deep_unpack();
        if(old===undefined)return;
        const value=key==='Shuffle'?new GLib.Variant('b',!old):new GLib.Variant('s',old==='None'?'Playlist':old==='Playlist'?'Track':'None');
        const cancel=this._cancel;
        proxy.get_connection().call(proxy.get_name(),proxy.get_object_path(),'org.freedesktop.DBus.Properties','Set',new GLib.Variant('(ssv)',['org.mpris.MediaPlayer2.Player',key,value]),null,Gio.DBusCallFlags.NO_AUTO_START,2000,cancel,(conn,res)=>{try{conn.call_finish(res);}catch(e){if(!cancel.is_cancelled())Main.notify('DEDEVERSE','Controle não suportado pelo player.');}});
    }
    _mediaCall(method) {
        const proxy=this._proxy;if(!proxy)return;
        proxy.call(method,null,Gio.DBusCallFlags.NO_AUTO_START,3000,this._cancel,(p,r)=>{try{p.call_finish(r);}catch(e){if(!this._cancel?.is_cancelled())logError(e);}});
    }
    _disconnectSpotify() {
        this._mediaGeneration=(this._mediaGeneration??0)+1;
        if(this._proxySignal)this._proxy.disconnect(this._proxySignal);
        this._proxySignal=0;this._proxy=null;
    }
    disable() {
        this._cancel?.cancel();
        this._artCancel?.cancel();this._artCancel=null;this._artUrl=null;
        this._http?.abort();this._http=null;this._positionPending=false;this._duration=0;this._lastDay=null;
        if(this._native){for(const {actor,visible} of this._native)actor.visible=visible;this._native=null;}
        this._menu?.box.remove_style_class_name('dv-menu');
        this._menu?.box.remove_style_class_name('dv-native-theme');
        if(this._watch)Gio.bus_unwatch_name(this._watch);
        if(this._timer)GLib.Source.remove(this._timer);
        if(this._notificationTimer)GLib.Source.remove(this._notificationTimer);
        this._notificationTimer=0;this._notificationRows=null;this._notificationEmpty=null;this._notificationHeading=null;this._notificationError=false;this._notificationScroll=null;this._notificationExpand=null;this._notificationSignature=null;this._iconRemoteEnabled=false;
        if(this._systemTimer)GLib.Source.remove(this._systemTimer);
        this._watch=this._timer=this._systemTimer=0;
        this._disconnectSpotify();
        this._root?.destroy();
        this._lastNativeSync=0;this._notificationList=null;this._agendaList=null;this._lastClock=null;this._digitRow=null;this._projectReadError=false;this._projects=null;this._projectList=null;this._editor=null;this._missions=null;
        this._root=this._clock=this._track=this._artist=this._stats=this._focusLabel=this._menu=this._cancel=this._cpu=this._date=this._meters=this._art=this._playIcon=this._playStatus=null;
    }
}
