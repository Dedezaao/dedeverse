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
            const avatar = Gio.File.new_for_path(this.path + '/assets/avatar.webp');
            if (avatar.query_exists(null))
                portrait.set_style('background-image: url("'+avatar.get_uri()+'"); background-size: cover;');
            else portrait.set_child(new St.Icon({icon_name:'avatar-default-symbolic',icon_size:90}));
            header.add_child(portrait);
            const identity = new St.BoxLayout({vertical:true});
            identity.add_child(new St.Label({text:'DEDEVERSE',style_class:'dv-title'}));
            identity.add_child(new St.Label({text:'EARTH 1610 // INTO THE MULTIVERSE',style_class:'dv-kicker'}));
            this._clock = new St.Label({style_class:'dv-clock'});
            
            header.add_child(identity);
            left.add_child(header);
            const time = this._card('LOCAL TIME // MULTIVERSE',right);
            time.add_style_class_name('dv-time');
            time.add_child(this._clock);
            this._date = new St.Label({style_class:'dv-date'});
            time.add_child(this._date);
            this._calendarCard=this._card('CALENDÁRIO // MISSÕES',right);
            this._month=new Date();this._month.setDate(1);
            this._calendarBody=new St.BoxLayout({vertical:true,style_class:'dv-calendar'});
            this._calendarCard.add_child(this._calendarBody);this._renderCalendar();
            const media = this._card('SPOTIFY // NOW PLAYING',left);
            const song = new St.BoxLayout({style_class:'dv-row'});
            this._art = new St.Icon({icon_name:'audio-x-generic-symbolic',icon_size:72,style_class:'dv-art'});
            song.add_child(this._art);
            const details = new St.BoxLayout({vertical:true,x_expand:true,style_class:'dv-song'});
            song.add_child(details);media.add_child(song);
            this._track = new St.Label({text:'Spotify desconectado',style_class:'dv-track'});
            this._track.clutter_text.ellipsize = Pango.EllipsizeMode.END;
            details.add_child(this._track);
            this._artist = new St.Label({text:''});
            this._artist.clutter_text.ellipsize = Pango.EllipsizeMode.END;
            details.add_child(this._artist);
            this._playStatus = new St.Label({style_class:'dv-muted'});details.add_child(this._playStatus);
            const controls = new St.BoxLayout({style_class:'dv-row'});
            for (const [label,method] of [['media-skip-backward-symbolic','Previous'],['media-playback-start-symbolic','PlayPause'],['media-skip-forward-symbolic','Next']]) {
                const button=this._iconButton(controls,label,method,()=>this._mediaCall(method));
                if(method==='PlayPause')this._playIcon=button.get_child();
            }
            media.add_child(controls);
            this._positionLabel=new St.Label({text:'— / —',style_class:'dv-muted'});media.add_child(this._positionLabel);
            this._progress=this._makeMeter(media);
            const row = new St.BoxLayout({vertical:true,style_class:'dv-column'});
            const focus = new St.BoxLayout({vertical:true,style_class:'dv-card',x_expand:true});
            focus.add_child(new St.Label({text:'FOCO // POMODORO',style_class:'dv-kicker'}));
            this._focusLabel = new St.Label({text:'25:00',style_class:'dv-clock'});
            focus.add_child(this._focusLabel);
            const fc = new St.BoxLayout({style_class:'dv-row'});
            this._button(fc,'Iniciar / pausar',()=>this._toggleFocus());
            this._button(fc,'Reset',()=>{this._deadline=0;this._remaining=1500;this._tick();});
            focus.add_child(fc); row.add_child(focus);
            const sys = new St.BoxLayout({vertical:true,style_class:'dv-card',x_expand:true});
            sys.add_child(new St.Label({text:'SYSTEM // STATUS',style_class:'dv-kicker'}));
            this._meters = {};
            for(const key of ['CPU','RAM','DISCO']){
                const label=new St.Label({text:key+' —'});
                sys.add_child(label);this._meters[key]={label,...this._makeMeter(sys)};
            }
            row.add_child(sys);
            right.add_child(row);
            const links = new St.BoxLayout({style_class:'dv-row'});
            for (const [label,url] of [['ChatGPT','https://chatgpt.com/'],['Agenda','https://calendar.google.com/'],['Gmail','https://mail.google.com/'],['GitHub','https://github.com/']])
                this._button(links,label,()=>{this._menu.close();try { Gio.AppInfo.launch_default_for_uri(url,null); } catch(e){logError(e);}});
            left.add_child(links);
            const nativeButton = new St.Button({label:'Agenda e notificações do GNOME  ▾',style_class:'dv-button',can_focus:true});
            this._root.add_child(nativeButton);
            this._native = this._menu.box.get_children().map(actor=>({actor,visible:actor.visible}));
            // Keep native actors intact; expose them on demand.
            this._native.forEach(({actor})=>actor.hide());
            this._nativeOpen=false;
            nativeButton.connect('clicked',()=>{
                this._nativeOpen=!this._nativeOpen;
                for(const {actor,visible} of this._native)actor.visible=this._nativeOpen&&visible;
                nativeButton.label='Agenda e notificações do GNOME  '+(this._nativeOpen?'▴':'▾');
            });
            this._menu.box.add_style_class_name('dv-menu');
            this._menu.box.add_style_class_name('dv-native-theme');
            this._remaining=1500; this._deadline=0;
            this._menu.box.insert_child_at_index(this._root,0);
            this._tick(); this._system();
            this._timer=GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT,1,()=>{this._tick();return GLib.SOURCE_CONTINUE;});
            this._systemTimer=GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT,5,()=>{this._system();return GLib.SOURCE_CONTINUE;});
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
        const nav=new St.BoxLayout({style_class:'dv-row'});
        this._button(nav,'‹',()=>{this._month.setMonth(this._month.getMonth()-1);this._renderCalendar();});
        nav.add_child(new St.Label({text:this._month.toLocaleDateString('pt-BR',{month:'long',year:'numeric'}).toUpperCase(),x_expand:true,y_align:Clutter.ActorAlign.CENTER}));
        this._button(nav,'›',()=>{this._month.setMonth(this._month.getMonth()+1);this._renderCalendar();});
        this._calendarBody.add_child(nav);
        const headings=new St.BoxLayout({style_class:'dv-calendar-row'});
        for(const d of ['D','S','T','Q','Q','S','S'])headings.add_child(new St.Label({text:d,style_class:'dv-day dv-muted'}));
        this._calendarBody.add_child(headings);
        const first=new Date(this._month.getFullYear(),this._month.getMonth(),1);
        const today=new Date();
        for(let week=0;week<6;week++){
            const row=new St.BoxLayout({style_class:'dv-calendar-row'});
            for(let day=0;day<7;day++){
                const d=new Date(first.getFullYear(),first.getMonth(),1-first.getDay()+week*7+day);
                const same=d.toDateString()===today.toDateString();
                row.add_child(new St.Label({text:String(d.getDate()),style_class:'dv-day'+(same?' dv-today':d.getMonth()!==first.getMonth()?' dv-muted':'')}));
            }
            this._calendarBody.add_child(row);
        }
    }
    _toggleFocus() {
        if(this._deadline){this._remaining=Math.max(0,Math.ceil((this._deadline-GLib.get_monotonic_time())/1e6));this._deadline=0;}
        else {if(!this._remaining)this._remaining=1500;this._deadline=GLib.get_monotonic_time()+this._remaining*1e6;}
        this._tick();
    }
    _tick() {
        const now=GLib.DateTime.new_now_local();
        this._clock.text=now.format('%H:%M');
        const day=now.format('%Y-%m-%d');if(this._lastDay!==day){this._lastDay=day;this._renderCalendar();}
        this._pollPosition();
        this._date.text=now.format('%A, %d/%m/%Y');
        if(this._deadline){this._remaining=Math.max(0,Math.ceil((this._deadline-GLib.get_monotonic_time())/1e6));if(!this._remaining){this._deadline=0;Main.notify('DEDEVERSE','Sessão de foco concluída!');}}
        this._focusLabel.text=String(Math.floor(this._remaining/60)).padStart(2,'0')+':'+String(this._remaining%60).padStart(2,'0');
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
        const url=get('mpris:artUrl')??'';
        if(url!==this._artUrl){this._artUrl=url;this._loadArt(url);}
    }
    _pollPosition() {
        const proxy=this._proxy;
        if(!proxy||!this._duration){this._positionLabel.text='— / —';this._progress.update(0);return;}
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
                this._positionLabel.text=fmt(position)+' / '+fmt(this._duration);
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
        if(this._systemTimer)GLib.Source.remove(this._systemTimer);
        this._watch=this._timer=this._systemTimer=0;
        this._disconnectSpotify();
        this._root?.destroy();
        this._root=this._clock=this._track=this._artist=this._stats=this._focusLabel=this._menu=this._cancel=this._cpu=this._date=this._meters=this._art=this._playIcon=this._playStatus=null;
    }
}
