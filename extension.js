import St from 'gi://St';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

export default class DedeVerse extends Extension {
    enable() {
        this._cancel = new Gio.Cancellable();
        this._menu = Main.panel.statusArea.dateMenu.menu;
        this._root = new St.BoxLayout({vertical:true, style_class:'dv-root'});
        try {
            const header = new St.BoxLayout({style_class:'dv-header'});
            const avatar = Gio.File.new_for_path(this.path + '/assets/avatar.webp');
            if (avatar.query_exists(null))
                header.add_child(new St.Icon({gicon:new Gio.FileIcon({file:avatar}),icon_size:100,style_class:'dv-avatar'}));
            const identity = new St.BoxLayout({vertical:true});
            identity.add_child(new St.Label({text:'DEDEVERSE',style_class:'dv-title'}));
            identity.add_child(new St.Label({text:'EARTH 1610 // ORIGIN STORY',style_class:'dv-kicker'}));
            this._clock = new St.Label({style_class:'dv-clock'});
            identity.add_child(this._clock);
            header.add_child(identity);
            this._root.add_child(header);
            const media = this._card('SPOTIFY // NOW PLAYING');
            this._track = new St.Label({text:'Spotify desconectado',style_class:'dv-track'});
            this._track.clutter_text.ellipsize = 3;
            media.add_child(this._track);
            this._artist = new St.Label({text:''});
            this._artist.clutter_text.ellipsize = 3;
            media.add_child(this._artist);
            const controls = new St.BoxLayout({style_class:'dv-row'});
            for (const [label,method] of [['⏮','Previous'],['⏯','PlayPause'],['⏭','Next']])
                this._button(controls,label,()=>this._mediaCall(method));
            media.add_child(controls);
            const row = new St.BoxLayout({style_class:'dv-row'});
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
            this._stats = new St.Label({text:'Carregando…'});
            sys.add_child(this._stats); row.add_child(sys);
            this._root.add_child(row);
            const links = new St.BoxLayout({style_class:'dv-row'});
            for (const [label,url] of [['ChatGPT','https://chatgpt.com/'],['Agenda','https://calendar.google.com/'],['Gmail','https://mail.google.com/'],['GitHub','https://github.com/']])
                this._button(links,label,()=>{this._menu.close();try { Gio.AppInfo.launch_default_for_uri(url,null); } catch(e){logError(e);}});
            this._root.add_child(links);
            this._remaining=1500; this._deadline=0;
            this._menu.box.add_child(this._root);
            this._tick(); this._system();
            this._timer=GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT,1,()=>{this._tick();return GLib.SOURCE_CONTINUE;});
            this._systemTimer=GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT,5,()=>{this._system();return GLib.SOURCE_CONTINUE;});
            this._watch=Gio.bus_watch_name(Gio.BusType.SESSION,'org.mpris.MediaPlayer2.spotify',Gio.BusNameWatcherFlags.NONE,
                ()=>this._connectSpotify(),()=>{this._disconnectSpotify();this._refreshSpotify();});
        } catch(e) {this.disable();throw e;}
    }
    _card(title) {
        const card=new St.BoxLayout({vertical:true,style_class:'dv-card'});
        card.add_child(new St.Label({text:title,style_class:'dv-kicker'}));
        this._root.add_child(card);return card;
    }
    _button(parent,label,action) {
        const button=new St.Button({label,style_class:'dv-button',can_focus:true,reactive:true,x_expand:true});
        button.connect('clicked',action);parent.add_child(button);
    }
    _toggleFocus() {
        if(this._deadline){this._remaining=Math.max(0,Math.ceil((this._deadline-GLib.get_monotonic_time())/1e6));this._deadline=0;}
        else {if(!this._remaining)this._remaining=1500;this._deadline=GLib.get_monotonic_time()+this._remaining*1e6;}
        this._tick();
    }
    _tick() {
        const now=GLib.DateTime.new_now_local();
        this._clock.text=now.format('%H:%M:%S  ·  %d/%m/%Y');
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
            this._stats.text='CPU  '+(pct===null?'—':pct+'%')+'\nRAM  '+ram+'%\nDISCO  '+(size?Math.round(100*(1-free/size))+'%':'—');
        }catch(e){this._stats.text='Métricas indisponíveis';}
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
        if(this._watch)Gio.bus_unwatch_name(this._watch);
        if(this._timer)GLib.Source.remove(this._timer);
        if(this._systemTimer)GLib.Source.remove(this._systemTimer);
        this._watch=this._timer=this._systemTimer=0;
        this._disconnectSpotify();
        this._root?.destroy();
        this._root=this._clock=this._track=this._artist=this._stats=this._focusLabel=this._menu=this._cancel=this._cpu=null;
    }
}
