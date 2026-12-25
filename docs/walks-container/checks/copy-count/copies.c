// Copies of stretches of a reference chromosome in the same chromosome of other assemblies, by 31-mers sampled from each.
// usage: copies regions.tsv(id p q) ref.fa other.fa...   prints id, file, k-mers used, median copies in ref, mean change, share with fewer copies
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#define K 31
#define PER 3000
typedef uint64_t u64; static const u64 M=(1ULL<<62)-1; static signed char C[256];
static u64 *H; static int *I; static u64 cap; static int nq; static u64 *Q; static int *cnt;
static inline u64 h(u64 x){x*=0x9E3779B97F4A7C15ULL; return x^(x>>29);}
static char *load(const char*p,long*n){FILE*f=fopen(p,"rb"); if(!f){perror(p);exit(1);} fseek(f,0,SEEK_END); long z=ftell(f); rewind(f); char*b=malloc(z+1); if(fread(b,1,z,f)!=(size_t)z)exit(1); fclose(f); long o=0; for(long i=0;i<z;i++){ if(b[i]=='>'){ while(i<z&&b[i]!='\n')i++; b[o++]='N'; } else if(b[i]>' ') b[o++]=b[i]; } *n=o; return b;}
static int find(u64 k,int add){u64 i=h(k)&(cap-1); while(I[i]>=0){ if(H[i]==k) return I[i]; i=(i+1)&(cap-1);} if(!add) return -1; H[i]=k; I[i]=nq; Q[nq]=k; return nq++;}
static void scan(const char*s,long n){memset(cnt,0,sizeof(int)*nq); u64 f=0,r=0; int l=0; for(long i=0;i<n;i++){int c=C[(unsigned char)s[i]]; if(c<0){l=0;continue;} f=((f<<2)|c)&M; r=(r>>2)|((u64)(3-c)<<60); if(++l>=K){int j=find(f<r?f:r,0); if(j>=0)cnt[j]++;}}}
static int cmp(const void*a,const void*b){return *(int*)a-*(int*)b;}
int main(int a,char**v){memset(C,-1,256); for(int i=0;i<4;i++){C[(int)"ACGT"[i]]=i;C[(int)"acgt"[i]]=i;}
 static char id[4096][64]; static long p[4096],q[4096]; int R=0; FILE*f=fopen(v[1],"r"); while(R<4096&&fscanf(f,"%63s %ld %ld",id[R],&p[R],&q[R])==3)R++;
 long n; char*s=load(v[2],&n); s++; n--;   // drop the N put for the header, so offsets are the reference's
 cap=1; while(cap<(u64)R*PER*4)cap<<=1; H=malloc(cap*8); I=malloc(cap*4); memset(I,-1,cap*4); Q=malloc((u64)R*PER*8+8); cnt=malloc((u64)R*PER*4+4);
 int **L=malloc(R*sizeof(int*)), *m=calloc(R,4);
 for(int g=0;g<R;g++){L[g]=malloc(PER*4); long w=q[g]-p[g]-K+1; if(w<1)continue; int t=w<PER?w:PER; for(int x=0;x<t;x++){long at=p[g]+(long)((double)x*w/t); u64 fw=0,rv=0; int ok=1; for(int y=0;y<K;y++){int c=C[(unsigned char)s[at+y]]; if(c<0){ok=0;break;} fw=(fw<<2)|c; rv=(rv>>2)|((u64)(3-c)<<60);} if(ok)L[g][m[g]++]=find(fw<rv?fw:rv,1);}}
 scan(s,n); int*base=malloc(nq*4+4); memcpy(base,cnt,nq*4); free(s-1); int*t=malloc(PER*4);
 for(int k=3;k<a;k++){s=load(v[k],&n); scan(s,n); free(s); for(int g=0;g<R;g++){int u=0,lost=0; double d=0; for(int x=0;x<m[g];x++){int j=L[g][x]; if(base[j]>20)continue; t[u++]=base[j]; d+=cnt[j]-base[j]; lost+=cnt[j]<base[j];} if(u)qsort(t,u,4,cmp); printf("%s\t%s\t%d\t%d\t%.3f\t%.3f\n",id[g],strrchr(v[k],'/')?strrchr(v[k],'/')+1:v[k],u,u?t[u/2]:0,u?d/u:0,u?(double)lost/u:0);} fflush(stdout);} }
