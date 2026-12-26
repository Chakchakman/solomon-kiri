/* Interactive turntable. The desktop and streaming player share the vinyl processor. */
(() => {
  'use strict';
  const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
  const wrap = (x, length) => (x % length + length) % length;
  const ease = (dt, seconds) => 1 - Math.exp(-dt / seconds);
  const noop = () => {};

  const touch=window.shotoMobile=!!(navigator.userAgentData?.mobile||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||
    matchMedia('(pointer:coarse)').matches&&navigator.maxTouchPoints);
  class SpinDeck {
    constructor({disc, tracks, onChange = noop, onRotate = noop}) {
      if (!disc || !tracks?.length) throw new Error('Не задан диск или список треков');
      Object.assign(this, {disc, tracks, onChange, onRotate});
      this.index = this.ticket = this.angle = this.pending = this.offset = 0;
      this.level = 1;
      this.speed = 1;
      this.pointer = this.previous = this.error = null;
      this.playing = this.loading = this.scratching = false;
      this.motion = matchMedia('(prefers-reduced-motion: reduce)');
      this.last = performance.now();
      this.events = [];
      const listen = (el, name, fn, capture = false) => {
        el.addEventListener(name, fn, capture);
        this.events.push(() => el.removeEventListener(name, fn, capture));
      };
      listen(disc, 'pointerdown', e => {
        if (e.button !== 0 || !e.isPrimary || this.pointer !== null) return;
        this.ignoreClick = 0;
        if(this.scratching&&this.vinyl)this.vinyl.port.postMessage('grip');
        this.pointer = e.pointerId;
        this.start = this.previous = this._point(e);
        this.direction=null;
        this.finger=e.pointerType==='touch'||e.pointerType==='pen';
        this.radius=this.disc.getBoundingClientRect().width/2;
        this.linear = Math.hypot(this.start.x, this.start.y) < .26;
        this.dragged = false;
        disc.focus({preventScroll:true});
        try { disc.setPointerCapture(e.pointerId); } catch (_) {}
        this._begin();
      });
      listen(disc, 'click', e => {
        if ((e.detail || this.finger) && performance.now() < this.ignoreClick) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      }, true);
      listen(disc, 'dragstart', e => e.preventDefault());
      listen(disc, 'pointerenter', e => {
        if (this.pointer === null) this.previous = this._point(e);
      });
      listen(disc, 'pointermove', e => this._move(e));
      listen(disc, 'pointerleave', () => {
        if (this.pointer === null) this._end();
      });
      const release = e => {
        if (this.pointer !== e.pointerId) return;
        if (this.dragged) this.ignoreClick = performance.now() + 440;
        this._end();
      };
      listen(window, 'pointerup', release, true);
      listen(window, 'pointercancel', release, true);
      listen(disc, 'lostpointercapture', release);
      listen(window, 'blur', () => this._end());
      listen(document, 'visibilitychange', () => {
        this.last = performance.now();
        if(this.stream){this.visibility();return}
        if (document.hidden) {
          this._end();
          this._stop();
          this._sleep();
        } else if (this.playing && this.ctx) {
          const ticket = this.ticket;
          this._wake().catch(() => this._fail(ticket));
        }
      });
      this.frame = t => {
        this._tick(t);
        if (!this.dead) this.raf = requestAnimationFrame(this.frame);
      };
      this.raf = requestAnimationFrame(this.frame);
      this._emit();
    }

    state() {
      const {index, playing, loading, scratching, error} = this;
      return {index, playing, loading, scratching, error};
    }
    _emit() { if (!this.dead) this.onChange(this.state()); }
    _point(e) {
      const r = this.disc.getBoundingClientRect();
      return {x: 2 * (e.clientX - r.left) / r.width - 1,
              y: 2 * (e.clientY - r.top) / r.height - 1};
    }
    _move(e) {
      const hover = this.pointer === null;
      if (hover ? (e.pointerType !== 'mouse' || e.buttons) : (e.pointerId !== this.pointer)) return;
      const a = this.previous, b = this._point(e);
      this.previous = b;
      if (!a) return;
      let dx = b.x - a.x, dy = b.y - a.y;
      if(!hover&&(this.finger||this.vinyl)&&!this.dragged){
        dx=b.x-this.start.x;dy=b.y-this.start.y;
        if(Math.hypot(dx,dy)*this.radius<(this.finger?5:3))return;
        this.dragged=true;
        const dist=Math.hypot(dx,dy),along=Math.abs(this.start.x*dy-this.start.y*dx);
        // Keep straight pushes predictable near the spindle and on radial swipes.
        this.direction=this.linear||along<.36*dist?(Math.abs(dx)>=Math.abs(dy)?'x':'y'):'arc'
      }
      if (Math.hypot(dx, dy) < .002) return;
      if (!hover && Math.hypot(b.x - this.start.x, b.y - this.start.y) > .04) this.dragged = true;
      // A circular grab follows the groove. Through the spindle, use a straight DJ push.
      const theta = Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y) * 180 / Math.PI;
      const slide = (dx - .65 * dy) * 112;
      const nearAxis = Math.min(Math.hypot(a.x, a.y), Math.hypot(b.x, b.y)) < .21;
      let degrees=hover?slide*.76:(this.linear||nearAxis?slide:theta);
      if(!hover&&this.vinyl){
        if(this.direction==='x')degrees=dx*112;
        else if(this.direction==='y')degrees=-dy*112;
        else degrees=clamp(degrees,-85,85)
      }else if(!hover&&this.finger){
        if(this.direction==='x')degrees=dx*128;
        else if(this.direction==='y')degrees=-dy*128;
        else degrees=clamp(degrees,-65,65)*1.45
      }
      this._begin();
      this._drag(degrees);
    }
    _drag(degrees){
      this.pending+=degrees;
      if(this.vinyl&&this.playing&&this.voice)this.vinyl.port.postMessage(degrees/200)
    }
    _begin() {
      clearTimeout(this.release);
      if (this.pointer === null) this.release = setTimeout(() => this._end(), this.vinyl ? 135 : 104);
      if (!this.scratching) {
        if(this.vinyl)this._grab();
        this.scratching = true;
        this._emit();
      }
    }
    _end() {
      clearTimeout(this.release);
      const id = this.pointer;
      this.pointer = this.previous = null;
      if (id !== null && this.disc.hasPointerCapture(id)) this.disc.releasePointerCapture(id);
      if (this.scratching) {
        this.vinyl?.port.postMessage('release');
        this.scratching = false;
        this._emit();
      }
    }
    scratch(seconds) {
      if (this.dead || !Number.isFinite(seconds)) return;
      this.keyPush=true;
      this._begin();
      this.keyPush=false;
      this._drag(clamp(seconds,-1.5,1.5)*200);
    }
    _tick(t) {
      const dt = clamp((t - this.last) * .001, .001, .06);
      this.last = t;
      if (document.hidden) return;
      const delta = this.pending * ease(dt, .024);
      this.pending -= delta;
      // Faster recovery from hand motion than from letting the motor take over.
      const target = this.scratching ? clamp(delta / dt / 200, -5, 5) : 1;
      this.speed += (target - this.speed) * ease(dt, this.scratching ? .016 : .059);
      if (Math.abs(this.speed - target) < .001) this.speed = target;
      const rpm = (this.tracks[this.index].bpm || 112) / 112;
      const motor = this.scratching || this.motion.matches ? 0 : dt * this.speed * (this.playing?39:18) * rpm;
      this.angle += delta + motor;
      if (Math.abs(delta + motor) > 1e-7) this.onRotate(this.angle);
      if (this.playing && !this.loading && this.buffer) this._rate(this.vinyl?1:this.speed);
    }

    toggle() {
      if (this.dead) return;
      if (!this.playing) return this._play();
      this._cancel();
      this._sleep();
      this._emit();
    }
    change(delta = 1) {
      if (this.dead || !Number.isFinite(delta)) return;
      const resume = this.playing;
      this._cancel();
      this.index = wrap(this.index + Math.trunc(delta), this.tracks.length);
      this.buffer = this.reverse = this.error = null;
      this.offset = 0;
      if (resume) return this._play();
      this._emit();
    }
    async prime() {
      this._cancel();
      return this._play(this.tracks[this.index].cue,true);
    }
    releaseCue(elapsed=0){
      if(!this.buffer||!this.playing||!this.loading)return;
      this.offset=wrap(this.tracks[this.index].cue+elapsed,this.buffer.duration);
      this.loading=false;
      this._rate(1);this._emit();
    }
    get position() {
      const v=this.voice;
      return this.offset + (v ? (this.ctx.currentTime-v.time)*v.rate : 0);
    }
    pause(){
      if(this.playing)this.toggle()
    }
    output() {
      if (!this.master) {
        this.master = this.ctx.createGain();
        this.master.gain.value = this.level;
        this.master.connect(this.ctx.destination);
      }
      return this.master;
    }
    setLevel(value) {
      this.level = clamp(value, 0, 1);
      if (this.master) this.master.gain.setTargetAtTime(this.level, this.ctx.currentTime, .012);
    }
    // Keep a single player on the beat. Scratch a short window centred at
    // the exact playhead, before the shared volume control.
    _prepareVinyl(){
      const ctx=this.ctx;
      if(!ctx.audioWorklet||!window.AudioWorkletNode)return;
      const code='('+grooveModule.toString()+')()';
      const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
      ctx.audioWorklet.addModule(url).then(()=>{
        if(this.dead)return;
        const node=new AudioWorkletNode(ctx,'vinyl',{
          outputChannelCount:[2],processorOptions:{desktop:true}
        });
        const bus=this.bus=ctx.createGain();
        node.connect(this.output());
        bus.connect(node);
        this.vinyl=node;
        node.onprocessorerror=()=>{
          bus.disconnect();node.disconnect();bus.connect(this.output());
          this.vinyl=null
        };
        // Loading the effect never blocks the first note.
        if(this.voice){
          this.voice.gain.disconnect();
          this.voice.gain.connect(bus);
          if(this.scratching)this._grab()
        }
      }).catch(noop).finally(()=>URL.revokeObjectURL(url))
    }
    _grab(){
      const b=this.buffer,head=this.vinyl;
      if(!head||!this.voice||this.loading||!this.playing)return;
      const half=Math.floor(Math.min(2*b.sampleRate,b.length/2));
      if(half<6)return;
      const start=wrap(Math.round(this.position*b.sampleRate)-half,b.length);
      const n=2*half,first=Math.min(n,b.length-start);
      const channels=[];
      for(let c=0;c<Math.min(b.numberOfChannels,2);c++){
        const samples=new Float32Array(n);
        b.copyFromChannel(samples.subarray(0,first),c,start);
        if(first<n)b.copyFromChannel(samples.subarray(first),c,0);
        channels.push(samples)
      }
      const type=this.pointer===null&&!this.keyPush?'hover':'hold';
      head.port.postMessage({type,channels,level:.84*(this.tracks[this.index].gain||1)},
                            channels.map(ch=>ch.buffer))
    }
    async _wake() {
      clearTimeout(this.sleep);
      if (this.ctx.state !== 'running') await this.ctx.resume();
    }
    _sleep() {
      clearTimeout(this.sleep);
      this.sleep = setTimeout(() => {
        if (this.ctx && (!this.playing || document.hidden)) this.ctx.suspend().catch(noop);
      }, 80);
    }
    async _play(cue, hold=false) {
      const id = ++this.ticket;
      const timeout = setTimeout(() => this._fail(id), 20000);
      this.error = null;
      this.playing = true;
      this.loading = hold || !this.buffer;
      this._emit();
      try {
        if(!this.ctx){
          const Context=window.AudioContext||window.webkitAudioContext;
          try{this.ctx=new Context({latencyHint:'interactive',sampleRate:44100})}
          catch{this.ctx=new Context({latencyHint:'interactive'})}
          try{this._prepareVinyl()}catch{}
        }
        // Resume on the actual user gesture, before any network wait.
        const ready = this._wake();
        const [buffer] = await Promise.all([this.buffer || this._load(), ready]);
        if (id !== this.ticket) return;
        if (Number.isFinite(cue))this.offset = cue;
        else if (!this.buffer) this.offset = this.tracks[this.index].leadIn || 0;
        this.buffer = buffer;
        if(hold)return true;
        this.loading = false;
        this._emit();
      } catch (_) { this._fail(id); }
      finally { clearTimeout(timeout); }
    }
    async _load() {
      const pending = this.abort = new AbortController();
      const key = this.tracks[this.index].src;
      const src = window.SHOTO_AUDIO?.[key] || key;
      let bytes;
      if (/^data:[^,]*;base64,/i.test(src)) {
        // No network request or origin dependency in the portable version.
        const text = src.slice(src.indexOf(',') + 1);
        if (Uint8Array.fromBase64) bytes = Uint8Array.fromBase64(text).buffer;
        else {
          const array = new Uint8Array(3 * text.length / 4);
          let offset = 0;
          for (let start = 0; start < text.length; start += 262144) {
            const raw = atob(text.slice(start, start + 262144));
            for (let i = 0; i < raw.length; i++) array[offset++] = raw.charCodeAt(i);
            if (start % 1048576 === 0) await new Promise(ok => setTimeout(ok, 0));
          }
          bytes = array.buffer.slice(0, offset);
        }
      } else {
        const response = await fetch(src, {signal:this.abort.signal});
        if (!response.ok) throw new Error('audio');
        bytes = await response.arrayBuffer();
      }
      if (pending.signal.aborted || this.tracks[this.index].src !== key) throw new Error("cancelled");
      const buffer = await this.ctx.decodeAudioData(bytes);
      // Quiet the loop seam even when the clip did not end at a zero crossing.
      const fade = Math.min(Math.floor(buffer.sampleRate * .005), Math.floor(buffer.length / 2));
      for (let c = 0; c < buffer.numberOfChannels; c++) {
        const data = buffer.getChannelData(c);
        for (let n = 0; n < fade; n++) {
          data[n] *= n / fade;
          data[buffer.length - 1 - n] *= n / fade;
        }
      }
      return buffer;
    }
    _fail(id) {
      if (id !== this.ticket || this.dead) return;
      this._cancel();
      this.error = 'Не удалось включить трек';
      this._sleep();
      this._emit();
    }
    _cancel() {
      ++this.ticket;
      this.abort?.abort();
      this._stop();
      this.playing = this.loading = false;
      this._end();
      this.pending = 0;
      this.speed = 1;
    }
    _backwards() {
      // A full stereo LP may take 85 MB. Reverse only the next three seconds.
      const b = this.buffer;
      const start = Math.round(this.offset * b.sampleRate) % b.length;
      const size = Math.min(3 * b.sampleRate, b.length);
      const rev = this.ctx.createBuffer(b.numberOfChannels, size, b.sampleRate);
      const head = Math.min(start, size);
      for (let c = 0; c < b.numberOfChannels; c++) {
        const input = b.getChannelData(c), output = rev.getChannelData(c);
        const split = size - head;
        if (split) output.set(input.subarray(b.length - split));
        output.set(input.subarray(start - head, start), split);
        output.reverse();
      }
      return rev;
    }
    _advance(t) {
      const v = this.voice;
      if (v) {
        if (v.rate < 0) v.left += (t - v.time) * v.rate;
        this.offset = wrap(this.offset + (t - v.time) * v.rate, this.buffer.duration);
        v.time = t;
      }
    }
    _stop() {
      this.vinyl?.port.postMessage('reset');
      if (!this.voice) return;
      const t = this.ctx.currentTime;
      this._advance(t);
      const {src, gain} = this.voice;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setTargetAtTime(0, t, .003);
      src.stop(t + .022);
      this.voice = null;
    }
    _rate(rate) {
      // Native AudioBufferSourceNode only accepts positive rates on some browsers.
      // Switch direction at the same sample, crossfading the two sources.
      if (Math.abs(rate) < .042) { this._stop(); return; }
      if (this.voice && rate * this.voice.rate < 0) this._stop();
      if (this.voice && rate < 0) {
        this._advance(this.ctx.currentTime);
        if (this.voice.left < .55) this._stop();
      }
      if (this.voice?.rate === rate) return;
      const ctx = this.ctx, backwards = rate < 0;
      if (!this.voice) {
        const src = ctx.createBufferSource(), gain = ctx.createGain();
        src.buffer = backwards ? this._backwards() : this.buffer;
        const t = ctx.currentTime;
        src.loop = !backwards;
        src.playbackRate.value = Math.abs(rate);
        src.connect(gain).connect(this.bus||this.output());
        gain.gain.setValueAtTime(0, t);
        gain.gain.setTargetAtTime(.84 * (this.tracks[this.index].gain || 1), t, .006);
        src.onended = () => { src.disconnect(); gain.disconnect(); };
        src.start(t, backwards ? 0 : this.offset);
        this.voice = {src, gain, time:t, rate, left:src.buffer.duration};
        if(this.vinyl&&this.scratching)this._grab();
      } else {
        const t = ctx.currentTime;
        this._advance(t);
        this.voice.src.playbackRate.setTargetAtTime(Math.abs(rate),t,.009);
        this.voice.rate = rate;
      }
    }
    destroy() {
      this.dead = true;
      this._cancel();
      clearTimeout(this.sleep);
      cancelAnimationFrame(this.raf);
      this.events.forEach(off => off());
      this.vinyl?.disconnect();
      this.ctx?.close().catch(noop);
      this.buffer = this.reverse = null;
    }
  }
  // A slip deck. The streamed song stays on beat while the hand moves a
  // second needle over a short snapshot of the record. No seeks or full decode.
  function grooveModule(){
    class Vinyl extends AudioWorkletProcessor {
      constructor(options){
        super();
        this.desktop=!!options?.processorOptions?.desktop;
        this.size=Math.ceil(sampleRate*2);
        if(!this.desktop){
          this.ring=[new Float32Array(this.size),new Float32Array(this.size)];
          this.slice=[new Float32Array(this.size),new Float32Array(this.size)]
        }
        this.reset();
        this.port.onmessage=({data})=>{
          if(data==='reset')this.reset();
          else if(this.desktop&&data==='grip')this.hover=false;
          else if(this.desktop&&data.channels){
            this.hover=data.type==='hover';
            // Re-grab during the short release fade without jumping to a new sample.
            if(this.slice&&this.mix>0){
              this.down=true;this.tail=0;
              return
            }
            this.slice=data.channels;
            this.length=this.slice[0].length;
            this.level=data.level;
            this.pressure=this.hover ? .68 : 1;
            this.goal=this.read=this.length/2;
            this.down=true;this.tail=0;
            this.speed=1;this.gain=1;
            this.mix=0;this.lowL=this.lowR=0
          }else if(data==='hold'&&!this.desktop){
            this.length=Math.min(this.write,this.size);
            const end=this.write%this.size;
            for(let ch=0;ch<2;ch++){
              const src=this.ring[ch],dst=this.slice[ch];
              if(this.write<this.size)dst.set(src.subarray(0,end));
              else{
                dst.set(src.subarray(end));
                dst.set(src.subarray(0,end),this.size-end)
              }
            }
            // Leave room for a push in either direction, including after a long hold.
            this.goal=this.read=this.length-Math.min(this.length*.5,sampleRate*.85);
            this.down=true;this.tail=this.speed=this.gain=0;
          }else if(data==='release'){
            this.down=false;
            this.tail=Math.min(sampleRate*.055,Math.abs(this.goal-this.read)*.65)
          }else if(this.down&&Number.isFinite(data)){
            this.goal=Math.max(1,Math.min(this.length-3,this.goal+data*sampleRate))
          }
        }
      }
      reset(){
        this.write=this.read=this.goal=this.speed=this.mix=this.gain=0;
        this.down=false;this.tail=this.length=this.lowL=this.lowR=0;
        this.level=this.pressure=1;this.hover=false;
        if(this.desktop)this.slice=null
      }
      sample(buf,i,t){
        const a=buf[i-1],b=buf[i],c=buf[i+1],d=buf[i+2];
        return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
      }
      process(inputs,outputs){
        const input=inputs[0],output=outputs[0],size=this.size;
        const left=input[0],right=input[1]||left;
        if(!left)return true;
        if(this.desktop&&(!this.slice||(!this.down&&this.tail<=0&&this.mix===0))){
          output[0].set(left);output[1].set(right);
          this.slice=null;
          return true
        }
        if(!this.down&&this.tail<=0&&this.mix===0){
          const pos=this.write%size;
          if(pos+left.length<=size){
            this.ring[0].set(left,pos);this.ring[1].set(right,pos);
            output[0].set(left);output[1].set(right);
            this.write+=left.length;
            return true
          }
        }
        const l=this.slice[0],r=this.slice[1]||l;
        const ease=1/((this.desktop ? .009 : .011)*sampleRate);
        const fade=1/(sampleRate*(this.desktop ? .036 : .024));
        const follow=sampleRate*(this.desktop ? .032 : .039);
        for(let i=0;i<left.length;i++){
          if(!this.desktop){
            const w=this.write++%size;
            this.ring[0][w]=left[i];this.ring[1][w]=right[i]
          }
          const touch=this.down||this.tail>0;
          if(this.tail>0)this.tail--;
          if((!touch&&this.mix<=0)||this.length<6){
            output[0][i]=left[i];output[1][i]=right[i];continue
          }
          this.mix=touch?Math.min(1,this.mix+fade*(this.desktop?3:2)):Math.max(0,this.mix-fade);
          // Smooth acceleration through zero. Reading faster raises the pitch.
          const target=touch?Math.max(-4,Math.min(4,(this.goal-this.read)/follow)):1;
          this.speed+=(target-this.speed)*ease;
          this.read=Math.max(1,Math.min(this.length-3,this.read+this.speed));
          const j=Math.floor(this.read),f=this.read-j;
          const amp=Math.min(1,Math.abs(this.speed)*5);
          this.gain+=(amp-this.gain)*ease*2;
          // A passing mouse grazes the record. A firm grip stops it fully.
          if(this.desktop){
            const pressure=this.hover ? .68 : 1;
            this.pressure+=Math.max(-fade,Math.min(fade,pressure-this.pressure))
          }
          const blend=this.mix*this.pressure;
          const dry=1-blend,wet=blend*this.gain*this.level;
          const tone=.94/(1+.34*Math.max(0,Math.abs(this.speed)-1));
          this.lowL+=tone*(this.sample(l,j,f)-this.lowL);
          this.lowR+=tone*(this.sample(r,j,f)-this.lowR);
          output[0][i]=left[i]*dry+wet*this.lowL;
          output[1][i]=right[i]*dry+wet*this.lowR
        }
        return true
      }
    }
    registerProcessor('vinyl',Vinyl)
  }
  // One streaming element across the dance, menu and chapters. Starting it on
  // the original tap keeps Android audio focus and avoids decoding a whole LP.
  class MobileDeck extends SpinDeck {
    constructor(options) {
      super(options);
      const a=this.stream=new Audio();
      a.loop=true;
      a.preload='metadata';
      a.setAttribute('playsinline','');
      a.addEventListener('playing',()=>{
        if(!this.playing||document.hidden){a.pause();return}
        if(this.loading){this.loading=false;this._emit()}
      });
      a.addEventListener('waiting',()=>{
        if(this.playing&&!a.paused&&!this.loading){this.loading=true;this._emit()}
      });
      a.addEventListener('pause',()=>{
        // A system interruption (e.g. a call) must not leave a false pause icon.
        if(a.paused&&!document.hidden&&!this.suspended&&this.playing&&!a.error){
          this._cancel();this._emit()
        }
      });
      a.addEventListener('error',()=>{if(a.error&&this.playing)this._fail(this.ticket)});
    }
    // Unlock on the play gesture. Only route the element once the processor is
    // ready, so an unavailable AudioWorklet never prevents the native player.
    _unlock(){
      const Context=window.AudioContext||window.webkitAudioContext;
      if(!Context||!window.AudioWorkletNode||!window.isSecureContext||this.noFx){this.noFx=true;return}
      if(this.fx){
        if(this.fx.state!=='running')this.fx.resume().catch(noop);
        return
      }
      try{
        const ctx=this.fx=new Context({latencyHint:'interactive'});
        const ready=ctx.resume();
        const code='('+grooveModule.toString()+')()';
        const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
        Promise.all([ready,ctx.audioWorklet.addModule(url)]).then(()=>{
          if(this.dead)return;
          const node=new AudioWorkletNode(ctx,'vinyl',{outputChannelCount:[2]});
          node.connect(ctx.destination);
          const input=ctx.createMediaElementSource(this.stream);
          const bypass=()=>{
            input.disconnect();node.disconnect();input.connect(ctx.destination);
            this.needle=null;this.noFx=true
          };
          node.onprocessorerror=bypass;
          try{
            input.connect(node);
            this.needle=node.port;
            if(this.scratching&&this.playing)this.needle.postMessage('hold')
          }catch{bypass()}
        }).catch(()=>{
          this.noFx=true;ctx.close().catch(noop)
        }).finally(()=>URL.revokeObjectURL(url))
      }catch{this.noFx=true}
    }
    _begin(){
      if(!this.scratching&&this.playing){
        this._unlock();
        this.needle?.postMessage('hold')
      }
      super._begin()
    }
    _end(){
      if(this.scratching)this.needle?.postMessage('release');
      if(this.noFx&&this.stream){
        this.stream.playbackRate=1;
        this.stream.preservesPitch=true
      }
      super._end()
    }
    _drag(degrees){
      this.pending+=degrees;
      if(!this.playing)return;
      if(this.needle)this.needle.postMessage(degrees/200);
      else if(this.noFx&&this.scratching){
        const audio=this.stream;
        audio.preservesPitch=false;
        audio.playbackRate=clamp(Math.abs(degrees)/5,.5,3);
      }
    }
    _select(){
      const {src}=this.tracks[this.index];
      const a=this.stream;
      if(this.source!==src||a.error){
        this.source=src;
        a.src=window.SHOTO_AUDIO?.[src]||src;
      }
      this.setLevel(this.level);
    }
    setLevel(value){
      this.level=clamp(value,0,1);
      const a=this.stream;
      if(!a)return;
      a.muted=!this.level;
      a.volume=this.level*.84*(this.tracks[this.index].gain||1);
    }
    async _play(cue){
      clearTimeout(this.park);
      this._unlock();
      const id=++this.ticket;
      const a=this.stream;
      this._select();
      this.error=null;
      this.playing=this.loading=true;
      this.suspended=false;
      this._emit();
      try{
        const start=Number.isFinite(cue)?cue:this.offset;
        if(Math.abs(a.currentTime-start)>.04)a.currentTime=start;
        await a.play();
        if(id!==this.ticket)return;
        this.loading=false;this._emit();
        return true
      }catch(e){
        if(!this.suspended)this._fail(id)
      }
    }
    _cancel(){
      const a=this.stream;
      this.offset=a.currentTime;
      this.suspended=false;
      super._cancel();
      a.pause();
      a.playbackRate=1;
      this.needle?.postMessage('reset');
      // Let the audio thread sleep on pause, never between sides of a record.
      clearTimeout(this.park);
      this.park=setTimeout(()=>{
        if(!this.playing&&this.fx?.state==='running')this.fx.suspend().catch(noop)
      },350);
    }
    visibility(){
      if(!this.playing){this._end();return}
      if(document.hidden){
        this.suspended=true;this._end();this.stream.pause();
        if(this.fx?.state==='running')this.fx.suspend().catch(noop)
      }else if(this.suspended){
        this._play(this.stream.currentTime)
      }
    }
    get position(){return this.stream.currentTime}
    destroy(){
      super.destroy();
      clearTimeout(this.park);
      this.fx?.close().catch(noop);
      this.stream.removeAttribute('src');this.stream.load()
    }
  }
  window.SpinDeck = touch?MobileDeck:SpinDeck;
})();
