/**
 * Mendeteksi "1 repetisi tarikan" dari sinyal sensor mentah (1 channel
 * uint16 dari notifikasi BLE) menggunakan hysteresis peak detection.
 *
 * REVISI TERBARU — user tetap melaporkan 1 tarikan dihitung 2x meski
 * sudah ada fix arah-berlawanan sebelumnya. Karena rasio "selalu tepat
 * 2x" (bukan acak), kemungkinan besar penyebabnya BUKAN cuma settling
 * arah berlawanan, tapi juga: gerakan tarikan fisik yang tidak mulus
 * sempat membuat sinyal turun sesaat di TENGAH tarikan (mis. karena
 * penyesuaian genggaman), lalu fall-cutoff ADAPTIF yang lumayan longgar
 * (50% dari puncak) keburu menganggap itu "tarikan selesai" padahal
 * user masih menarik — sisa gerakannya kebaca sebagai tarikan baru.
 *
 * 2 pengetatan tambahan:
 * 1. `minPullDurationMs` — repetisi BARU dianggap selesai kalau status
 *    'pulling' sudah berlangsung minimal sekian ms. Dip sesaat di tengah
 *    gerakan (biasanya <100ms) tidak akan keburu memicu "selesai".
 * 2. `fallRatio` diperketat (0.5 -> 0.35) — sinyal harus turun lebih
 *    dalam dari puncaknya sebelum dianggap benar-benar selesai.
 */

// export class RepDetector {
//   private baseline: number | null = null;
//   private state: 'rest' | 'pulling' = 'rest';
//   private pullDirection: 1 | -1 = 1;
//   private pullBaseline = 0;
//   private peakEffectiveDelta = 0;
//   private pullStartTime = 0;
//   private lastRepTime = 0;
//   private lastPullDirection: 1 | -1 | 0 = 0;

//   private readonly riseThreshold: number;
//   private readonly fallThreshold: number;
//   private readonly fallRatio: number;
//   private readonly refractoryMs: number;
//   private readonly maxPullDurationMs: number;
//   private readonly minPullDurationMs: number;
//   private readonly settleLockMs: number;
//   private readonly oppositeMultiplier: number;
//   private readonly baselineSmoothing = 0.05;

//   constructor(
//     riseThreshold = 60,
//     fallThreshold = 25,
//     refractoryMs = 500,
//     fallRatio = 0.35,
//     maxPullDurationMs = 2500,
//     settleLockMs = 700,
//     oppositeMultiplier = 2.2,
//     minPullDurationMs = 150
//   ) {
//     this.riseThreshold = riseThreshold;
//     this.fallThreshold = fallThreshold;
//     this.fallRatio = fallRatio;
//     this.refractoryMs = refractoryMs;
//     this.maxPullDurationMs = maxPullDurationMs;
//     this.settleLockMs = settleLockMs;
//     this.oppositeMultiplier = oppositeMultiplier;
//     this.minPullDurationMs = minPullDurationMs;
//   }

//   /** Masukkan 1 sample sensor baru. Return true kalau 1 repetisi baru terdeteksi. */
//   feed(value: number): boolean {
//     const now = Date.now();

//     if (this.baseline === null) {
//       this.baseline = value;
//       return false;
//     }

//     if (this.state === 'rest') {
//       const diff = value - this.baseline;
//       const direction: 1 | -1 = diff > 0 ? 1 : -1;
//       const withinRefractory = now - this.lastRepTime < this.refractoryMs;
//       const withinSettleLock = now - this.lastRepTime < this.settleLockMs;

//       const isOppositeDuringSettle =
//         withinSettleLock && this.lastPullDirection !== 0 && direction !== this.lastPullDirection;
//       const effectiveRiseThreshold = isOppositeDuringSettle
//         ? this.riseThreshold * this.oppositeMultiplier
//         : this.riseThreshold;

//       if (!withinRefractory && Math.abs(diff) >= effectiveRiseThreshold) {
//         this.state = 'pulling';
//         this.pullDirection = direction;
//         this.pullBaseline = this.baseline;
//         this.peakEffectiveDelta = Math.abs(diff);
//         this.pullStartTime = now;
//         return false;
//       }

//       this.baseline = this.baseline * (1 - this.baselineSmoothing) + value * this.baselineSmoothing;
//       return false;
//     }

//     // state === 'pulling'
//     const effectiveDelta = this.pullDirection * (value - this.pullBaseline);
//     this.peakEffectiveDelta = Math.max(this.peakEffectiveDelta, effectiveDelta);

//     const fallCutoff = Math.max(this.fallThreshold, this.peakEffectiveDelta * this.fallRatio);
//     const pullDuration = now - this.pullStartTime;
//     const timedOut = pullDuration > this.maxPullDurationMs;
//     const longEnoughToFinish = pullDuration >= this.minPullDurationMs;

//     if ((longEnoughToFinish && effectiveDelta <= fallCutoff) || timedOut) {
//       this.state = 'rest';
//       this.baseline = value;
//       this.lastRepTime = now;
//       this.lastPullDirection = this.pullDirection;
//       return true;
//     }

//     return false;
//   }

//   reset(): void {
//     this.baseline = null;
//     this.state = 'rest';
//     this.lastRepTime = 0;
//     this.peakEffectiveDelta = 0;
//     this.lastPullDirection = 0;
//   }
// }


export class ReppDetector {

  private baseline:number|null = null;

  private state:
  'idle' |
  'pulling' |
  'returning' |
  'confirming'
  = 'idle';


  private startPosition = 0;

  private direction:1|-1 = 1;

  private peak = 0;

  private confirmStart = 0;

  private lastRep = 0;


  // Anti noise
  private pullSamples = 0;


  constructor(

    // minimal perubahan untuk mulai dianggap tarikan
    private startThreshold = 80,

    // minimal perubahan total dianggap rep
    private minimumPeak = 120,

    // jarak kembali ke posisi awal
    private returnThreshold = 45,

    // waktu sensor harus stabil sebelum selesai
    private confirmTime = 300,

    // jeda antar rep
    private cooldown = 700,

    // jumlah sample berturut-turut sebelum pulling
    private minimumPullSamples = 3

  ){}



  feed(value:number):boolean {


    const now = Date.now();


    const diff =
      this.baseline !== null
      ? value - this.baseline
      : 0;



    console.log({

      state:this.state,

      value,

      baseline:this.baseline,

      peak:this.peak,

      diff

    });



    /*
    ==========================
       INITIAL SENSOR
    ==========================
    */


    if(this.baseline===null){

      this.baseline=value;

      return false;
    }





    /*
    ==========================
          CONFIRMING
    ==========================
    */


    if(this.state==="confirming"){



      const distance =
        Math.abs(
          value-this.startPosition
        );



      // sensor benar-benar kembali
      if(distance <= this.returnThreshold){



        if(now-this.confirmStart >= this.confirmTime){


          this.state="idle";

          this.peak=0;

          this.lastRep=now;


          console.log(
            "REP DETECTED",
            this.peak
          );


          return true;

        }


      }
      else {


        /*
        Jika ada tarikan baru ketika confirming,
        jangan reset baseline.
        Batalkan proses confirm.
        */

        if(Math.abs(
          value-this.baseline
        ) >= this.startThreshold){


          this.state="pulling";

          this.startPosition=this.baseline;

          this.direction =
            diff>0 ? 1:-1;


          this.peak=Math.abs(diff);

          this.pullSamples=0;

        }


      }


      return false;

    }







    /*
    ==========================
             IDLE
    ==========================
    */


    if(this.state==="idle"){



      if(
        now-this.lastRep
        <
        this.cooldown
      ){

        return false;

      }




      const absDiff =
        Math.abs(diff);



      /*
       Filter spike:
       harus muncul beberapa sample
      */


      if(absDiff >= this.startThreshold){


        this.pullSamples++;



        if(
          this.pullSamples
          >=
          this.minimumPullSamples
        ){



          this.state="pulling";


          this.startPosition =
            this.baseline;



          this.direction =
            diff>0 ? 1:-1;



          this.peak =
            absDiff;



          this.pullSamples=0;


        }


      }
      else {


        this.pullSamples=0;

      }



      return false;

    }







    /*
    ==========================
           PULLING
    ==========================
    */


    if(this.state==="pulling"){



      const delta =
        this.direction *
        (
          value -
          this.startPosition
        );



      this.peak =
        Math.max(
          this.peak,
          Math.abs(delta)
        );



      /*
       Pastikan bukan spike sekali
      */


      if(
        this.peak >=
        this.minimumPeak
      ){


        this.state="returning";


      }



      return false;

    }







    /*
    ==========================
          RETURNING
    ==========================
    */


    if(this.state==="returning"){



      const distance =
        Math.abs(
          value -
          this.startPosition
        );




      if(
        distance <=
        this.returnThreshold
      ){

        this.state="confirming";
        this.confirmStart=now;
      }

      return false;
    }

    return false;
  }

  reset(){
    this.baseline=null;
    this.state="idle";
    this.peak=0;
    this.pullSamples=0;
    this.lastRep=0;
  }
}

export class RepDetector {
  private baseline:number|null = null;
  private state: 'idle' | 'pulling' | 'returning' | 'confirming' = 'idle';
  private startPosition = 0;
  private direction: 1 | -1 = 1;
  private peak = 0;
  private confirmStart = 0;
  private lastRep = 0;
  private strokeStartChannel = 0;
  private strokePeakChannel = 0;
  private pullSamples = 0;

  constructor(
    private startThreshold = 80,
    private minimumPeak = 120,
    private returnThreshold = 45,
    private confirmTime = 300,
    private cooldown = 700,
    private minimumPullSamples = 3
  ){}

  feed(value:number):boolean {
    const now = Date.now();
    const diff = this.baseline !== null? value - this.baseline: 0;

    console.log({
      state: this.state,value,
      baseline: this.baseline,
      peak: this.peak, diff,
      strokeStart: this.strokeStartChannel,
      strokePeak: this.strokePeakChannel
    });

    // INITIAL SENSOR
    if(this.baseline === null){
      this.baseline=value;
      return false;
    }

    // CONFIRMING
    if(this.state === "confirming"){
      const distance = Math.abs(value-this.startPosition);

      if(distance <= this.returnThreshold){
        if(now-this.confirmStart >= this.confirmTime){
          this.state = "idle";
          this.peak = 0;
          this.lastRep = now;

          console.log("REP DETECTED", this.getStrokeChannel(), "channel");

          return true;
        }
      }
      else {
        if(Math.abs(value-this.baseline) >= this.startThreshold){
          this.state = "pulling";
          this.startPosition = this.baseline;
          this.direction = diff>0 ? 1:-1;
          this.peak = Math.abs(diff);

          // reset tracking tarikan baru
          this.strokeStartChannel = this.baseline;
          this.strokePeakChannel = value;

          this.pullSamples=0;
        }
      }
      return false;
    }

    // IDDLE
    if(this.state === "idle"){
      if(now-this.lastRep < this.cooldown){
        return false;
      }

      const absDiff = Math.abs(diff);

      if(absDiff >= this.startThreshold){
        this.pullSamples++;

        if(this.pullSamples >= this.minimumPullSamples){
          this.state="pulling";
          this.startPosition = this.baseline;
          this.direction = diff > 0 ? 1: -1;
          this.peak = absDiff;

          // Kalkulasi Panjang Tarikan
          this.strokeStartChannel = this.baseline;
          this.strokePeakChannel = value;

          this.pullSamples = 0;
        }
      }
      else {
        this.pullSamples = 0;
      }

      return false;
    }

    // PULLING
    if(this.state === "pulling"){
      const delta = this.direction * (value - this.startPosition);

      this.peak = Math.max(this.peak, Math.abs(delta));

      // Menyimpan Nilai Channel Tertinggi
      if(this.direction === 1){
        this.strokePeakChannel = Math.max(this.strokePeakChannel, value);
      }
      else{
        this.strokePeakChannel = Math.min(this.strokePeakChannel, value);
      }

      if(this.peak >= this.minimumPeak){
        this.state = "returning";
      }

      return false;
    }

    // RETURNING
    if(this.state === "returning"){
      const distance = Math.abs(value - this.startPosition);

      if(distance <= this.returnThreshold){
        this.state = "confirming";
        this.confirmStart = now;
      }

      return false;
    }

    return false;
  }

  // Menghitung Total Channel dalam 1 Tarikan
  getStrokeChannel(){
    return Math.abs(this.strokePeakChannel - this.strokeStartChannel);
  }

  reset(){
    this.baseline = null;
    this.state = "idle";
    this.peak = 0;
    this.pullSamples = 0;
    this.lastRep = 0;
    this.strokeStartChannel = 0;
    this.strokePeakChannel = 0;
  }
}