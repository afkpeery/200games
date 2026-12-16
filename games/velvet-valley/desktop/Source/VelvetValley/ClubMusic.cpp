#include "ClubMusic.h"
#include "Valley.h"
#include "ValleyArt.h"
#include "Components/AudioComponent.h"
#include "Sound/SoundWaveProcedural.h"

namespace
{
USoundWaveProcedural* StageTrack(AActor* Owner,UAudioComponent* Player,int Artist,int Cue,bool Alternate=false)
{
    auto* Wave=NewObject<USoundWaveProcedural>(Owner);
    Wave->SetSampleRate(Satin::Rate);
    Wave->NumChannels=1;
    Wave->Duration=INDEFINITELY_LOOPING_DURATION;
    TArray<int16> Waveform;
    Waveform.SetNumUninitialized(Cue<0 ? Satin::Samples(Artist) : Satin::Rate*3/4);
    for (int32 I=0;I<Waveform.Num();++I)
        Waveform[I]=Cue<0 ? Satin::TrackSample(Artist,I,Alternate) : Satin::CueSample(Artist,Cue,I);
    Wave->QueueAudio(reinterpret_cast<const uint8*>(Waveform.GetData()),Waveform.Num()*sizeof(int16));
    Player->SetSound(Wave);
    Player->SetVolumeMultiplier(.69f);
    return Wave;
}
}

void AValleyCity::SetMusic(int32 Artist,bool Alternate)
{
    if (!SetAudio)
    {
        SetAudio=ValleyArt::Attach<UAudioComponent>(this,RootComponent,FVector::ZeroVector);
        for (int I=0;I<3;++I)
            CueAudio.Add(ValleyArt::Attach<UAudioComponent>(this,RootComponent,FVector::ZeroVector));
    }
    Stings.Reset();
    if (!Personal.Open())
        for (int I=0;I<3;++I) Stings.Add(StageTrack(this,CueAudio[I],Artist,I));
    Score=StageTrack(this,SetAudio,Artist,-1,Alternate);
    SetAudio->Play();
}

void AValleyCity::Accent(int32 Button)
{
    if (!CueAudio.IsValidIndex(Button)) return;
    auto* Player=CueAudio[Button].Get();
    if (Player->IsPlaying()) Player->Stop();
    // A missed cue may repeat the previous button in a later bar.
    if (Stings[Button]->GetAvailableAudioByteCount()<Satin::Rate)
        Stings[Button]=StageTrack(this,Player,Club.Set.Artist,Button);
    Player->Play();
}
