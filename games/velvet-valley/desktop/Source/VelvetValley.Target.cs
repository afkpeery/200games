using UnrealBuildTool;

public class VelvetValleyTarget : TargetRules
{
    public VelvetValleyTarget(TargetInfo target) : base(target)
    {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_5;
        ExtraModuleNames.Add("VelvetValley");
    }
}
