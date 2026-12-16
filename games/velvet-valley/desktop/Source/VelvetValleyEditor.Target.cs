using UnrealBuildTool;

public class VelvetValleyEditorTarget : TargetRules
{
    public VelvetValleyEditorTarget(TargetInfo target) : base(target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_5;
        ExtraModuleNames.Add("VelvetValley");
    }
}
