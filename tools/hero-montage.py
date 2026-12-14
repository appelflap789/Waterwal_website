import subprocess, sys
src, out_base, ff = sys.argv[1], sys.argv[2], sys.argv[3]
X = 0.5
shots = [(0.5,6.24),(6.32,8.44),(8.52,10.2),(10.32,12.8),(17.76,19.28),(19.36,22.0),(22.08,25.12),(25.2,26.68),(26.76,29.4),(29.52,32.0),(32.08,34.48),(0.0,0.5)]
parts=[f"[0:v]trim={a}:{b},setpts=PTS-STARTPTS,fps=25,settb=1/25[s{i}]" for i,(a,b) in enumerate(shots)]
cur="s0"; t=shots[0][1]-shots[0][0]
for i in range(1,len(shots)):
    off=t-X; parts.append(f"[{cur}][s{i}]xfade=transition=fade:duration={X}:offset={off:.2f}[x{i}]")
    cur=f"x{i}"; t=off+(shots[i][1]-shots[i][0])
parts.append(f"[{cur}]setpts=1.25*PTS,fps=25,scale=1280:-2,format=yuv420p[v]")
fc=";".join(parts); print("length", round(t*1.25,2))
for args in (["-c:v","libx264","-preset","slow","-crf","29","-profile:v","high","-movflags","+faststart",out_base+".mp4"],
             ["-c:v","libvpx-vp9","-b:v","0","-crf","40","-row-mt","1",out_base+".webm"]):
    subprocess.run([ff,"-v","error","-y","-i",src,"-filter_complex",fc,"-map","[v]","-an"]+args,check=True)
subprocess.run([ff,"-v","error","-y","-ss","0.5","-i",src,"-frames:v","1","-c:v","libwebp","-quality","72",out_base+".webp"],check=True)
